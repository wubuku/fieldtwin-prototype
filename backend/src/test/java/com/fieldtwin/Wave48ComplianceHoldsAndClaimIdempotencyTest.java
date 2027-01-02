package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Wave48ComplianceHoldsAndClaimIdempotencyTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void complianceHoldsAndRebatePayoutBlockEnforcedOnWcbAndArCreditHold() throws Exception {
        String tenant = "w48-holds-rebate";
        String agreementNo = "AGR-W48-HOLDS-REBATE";

        // 1. Fresh tenant: no active holds
        mockMvc.perform(get("/api/v1/channel/compliance-holds")
                        .param("dealerCode", "DLR-001")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.wcbHoldActive").value(false))
                .andExpect(jsonPath("$.arCreditHoldActive").value(false))
                .andExpect(jsonPath("$.rebateCashPayoutBlocked").value(false))
                .andExpect(jsonPath("$.wholeGoodsShipmentBlocked").value(false));

        // 2. Place WCB hold -> rebate cash payout blocked with 409 WCB_HOLD_PAYOUT_BLOCKED
        seedActiveAgreement(tenant, agreementNo, "DLR-001");
        mockMvc.perform(post("/api/v1/channel/agreements/{agreementNo}/wcb-hold", agreementNo)
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": true,
                                  "reason": "WCB clearance expired"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.wcbHold").value(true));

        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "docType": "REBATE_PAYOUT",
                                  "amountCad": 4200.00
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("WCB_HOLD_PAYOUT_BLOCKED"));

        // Rebates summary surfaces complianceHolds.rebateCashPayoutBlocked=true
        mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complianceHolds.wcbHoldActive").value(true))
                .andExpect(jsonPath("$.complianceHolds.rebateCashPayoutBlocked").value(true));

        // 3. Release WCB hold, then place AR_CREDIT_HOLD -> rebate cash payout blocked with 409 AR_CREDIT_HOLD_PAYOUT_BLOCKED
        mockMvc.perform(post("/api/v1/channel/agreements/{agreementNo}/wcb-hold", agreementNo)
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": false,
                                  "reason": "Renewed WCB certificate verified"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/finance/credit-hold")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": true,
                                  "reason": "AR > 60d overdue"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "docType": "REBATE_PAYOUT",
                                  "amountCad": 4200.00
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("AR_CREDIT_HOLD_PAYOUT_BLOCKED"));

        // 4. Release AR_CREDIT_HOLD -> rebate cash payout succeeds (200)
        mockMvc.perform(post("/api/v1/finance/credit-hold")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": false,
                                  "reason": "AR settled via offset"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "docType": "REBATE_PAYOUT",
                                  "amountCad": 4200.00
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docType").value("REBATE_PAYOUT"));
    }

    @Test
    void wholeGoodsDealerDispatchBlockedByArCreditHoldAndUnblockedOnRelease() throws Exception {
        String tenant = "w48-trade-ar-hold";

        // 1. Before customs clearance -> 412 CUSTOMS_HOLD_BLOCKED
        mockMvc.perform(post("/api/v1/trade/shipments/dispatch-dealer")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"quantity\":4}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode").value("CUSTOMS_HOLD_BLOCKED"));

        // 2. Clear customs, then place AR_CREDIT_HOLD -> 409 AR_CREDIT_HOLD_SHIPMENT_BLOCKED
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customsStatus").value("CUSTOMS_CLEARED"));

        mockMvc.perform(post("/api/v1/finance/credit-hold")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": true,
                                  "reason": "AR > 60d overdue"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/shipments/dispatch-dealer")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"quantity\":4}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("AR_CREDIT_HOLD_SHIPMENT_BLOCKED"));

        // 3. Release AR_CREDIT_HOLD -> outbound whole-goods dispatch succeeds (200)
        mockMvc.perform(post("/api/v1/finance/credit-hold")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dealerCode": "DLR-001",
                                  "hold": false,
                                  "reason": "Wire transfer cleared"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/shipments/dispatch-dealer")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"quantity\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dispatched").value(true))
                .andExpect(jsonPath("$.dealerCode").value("DLR-001"))
                .andExpect(jsonPath("$.complianceHolds.wholeGoodsShipmentBlocked").value(false));
    }

    @Test
    void submitClaimIdempotentEnforcesRbacUniqueClaimNoAndAmountValidation() throws Exception {
        String tenant = "w48-idempotent-claims";

        // 1. Unauthorized persona (eu / p4) -> 403 FORBIDDEN_PERSONA
        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientSubmissionId\":\"SUB-W48-EU-001\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        // 2. Negative claim amount -> 400 INVALID_CLAIM_AMOUNT
        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "clientSubmissionId": "SUB-W48-NEG-001",
                                  "partsCostCad": -10.00,
                                  "laborCostCad": 100.00
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CLAIM_AMOUNT"));

        // 3. Two distinct submissions without explicit claimNo generate two distinct unique claimNos and sum amounts
        MvcResult r1 = mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "clientSubmissionId": "SUB-W48-UNIQ-001",
                                  "serialNo": "BF-LT20-2026-0891",
                                  "partsCostCad": 120.50,
                                  "laborCostCad": 80.25
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimedAmountCad").value(200.75))
                .andReturn();

        MvcResult r2 = mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "clientSubmissionId": "SUB-W48-UNIQ-002",
                                  "serialNo": "BF-LT20-2026-0891",
                                  "partsCostCad": 150.00,
                                  "laborCostCad": 50.00
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimedAmountCad").value(200.00))
                .andReturn();

        JsonNode n1 = objectMapper.readTree(r1.getResponse().getContentAsString());
        JsonNode n2 = objectMapper.readTree(r2.getResponse().getContentAsString());
        assertThat(n1.get("claimNo").asText()).isNotEqualTo(n2.get("claimNo").asText());
        assertThat(n1.get("claimNo").asText()).startsWith("WC-2026-");
        assertThat(n2.get("claimNo").asText()).startsWith("WC-2026-");

        // 4. Replaying SUB-W48-UNIQ-001 returns 409 IDEMPOTENT_DUPLICATE_BLOCKED
        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientSubmissionId\":\"SUB-W48-UNIQ-001\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENT_DUPLICATE_BLOCKED"));
    }

    private void seedActiveAgreement(String tenantId, String agreementNo, String dealerCode) {
        jdbcTemplate.update("""
                        INSERT INTO channel_agreements (
                            agreement_no, tenant_id, dealer_code, version_tag, status,
                            provenance_verified, wcb_hold, force_majeure_active, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                        """,
                agreementNo, tenantId, dealerCode, "v1.0", "ACTIVE", true, false, false);
    }
}
