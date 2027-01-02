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

/**
 * Wave 49: P0 Security Boundary, RBAC, Double-Blind & Financial Integrity Hardening Tests.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Wave49SecurityBoundaryAndIntegrityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void canonicalDomainBlocksDealerAndOemFromConfidentialTables() throws Exception {
        // Dealer (p7) blocked from trade_order_links, supplier_products, settlement_documents
        mockMvc.perform(get("/api/v1/canonical/tables/trade_order_links")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("DEALER_TABLE_ACCESS_DENIED"));

        mockMvc.perform(get("/api/v1/canonical/tables/supplier_products")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("DEALER_TABLE_ACCESS_DENIED"));

        // OEM Factory (oem_a / p11) blocked from trade_orders, agreements, sales_transactions
        mockMvc.perform(get("/api/v1/canonical/tables/trade_orders")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("OEM_DOUBLE_BLIND_TABLE_DENIED"));

        mockMvc.perform(get("/api/v1/canonical/tables/agreements")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("OEM_DOUBLE_BLIND_TABLE_DENIED"));

        // OEM Finance Controller (p3) retains authorized access to settlement_documents
        mockMvc.perform(get("/api/v1/canonical/tables/settlement_documents")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());
    }

    @Test
    void settlementEndpointsEnforceRbacDocTypeAllowlistAndDuplicateRejection() throws Exception {
        String tenant = "w49-settlements";

        // Dealer (p7) cannot create settlements
        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"docType\":\"CREDIT_MEMO\",\"amountCad\":150.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        // Invalid docType rejected with 400
        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"docType\":\"FAKE_DOC\",\"amountCad\":150.00}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_SETTLEMENT_DOC_TYPE"));

        // Valid creation succeeds, duplicate docNo rejected with 409
        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"docNo\":\"CM-W49-001\",\"dealerCode\":\"DLR-001\",\"docType\":\"CREDIT_MEMO\",\"amountCad\":240.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo").value("CM-W49-001"));

        mockMvc.perform(post("/api/v1/settlements")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"docNo\":\"CM-W49-001\",\"dealerCode\":\"DLR-001\",\"docType\":\"CREDIT_MEMO\",\"amountCad\":240.00}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_SETTLEMENT_DOC"));

        // P12 Parts Manager retains reconciliation permission
        mockMvc.perform(post("/api/v1/settlements/CM-W49-001/reconcile")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reconciled").value(true))
                .andExpect(jsonPath("$.reconciliationDocNo").value("RECON-CM-W49-001"));
    }

    @Test
    void warrantyRuleWritebackEnforcesRbacAndAuthoritativeAssetHoursFloor() throws Exception {
        // Dealer (p5) cannot persist rule-engine writeback to claim
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "claimNumber": "WC-2026-0891",
                                  "persistToClaim": true,
                                  "meterSource": "OCR_PANEL",
                                  "hoursLogged": 100,
                                  "expectedVersion": 1
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        Integer currentVersion = jdbcTemplate.queryForObject(
                "SELECT row_version FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'",
                Integer.class);
        assertThat(currentVersion).isNotNull();

        // Even with meterSource=OCR_PANEL and low hoursLogged=100, persistToClaim enforces authoritative asset hours floor
        MvcResult result = mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "claimNumber": "WC-2026-0891",
                                  "persistToClaim": true,
                                  "expectedVersion": %d,
                                  "meterSource": "OCR_PANEL",
                                  "hoursLogged": 100,
                                  "monthsElapsed": 6
                                }
                                """.formatted(currentVersion)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistedToClaim").value(true))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        boolean floorEnforced = false;
        for (JsonNode item : json.path("trace")) {
            if ("WARRANTY_GPS_HOURS_FLOOR".equals(item.path("ruleId").asText())
                    && "FLOOR_ENFORCED".equals(item.path("verdict").asText())) {
                floorEnforced = true;
                break;
            }
        }
        assertThat(floorEnforced).isTrue();
    }

    @Test
    void mediaUploadIgnoresClientExifStrippedFlagAndBlocksOemUntilRedacted() throws Exception {
        String tenant = "w49-media-redaction";

        // Upload with spoofed exifStripped=true must still persist exifStripped=false
        MvcResult uploadRes = mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "resourceScope": "CLAIM_SCOPED",
                                  "resourceName": "spoofed-exif.jpg",
                                  "mimeType": "image/jpeg",
                                  "exifStripped": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.exifStripped").value(false))
                .andReturn();

        String resourceId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .get("resourceId").asText();

        // OEM factory (oem_a) blocked from accessing unredacted CLAIM_SCOPED media
        mockMvc.perform(get("/api/v1/media/resources/{resourceId}/content", resourceId)
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("REDACTION_REQUIRED"));

        // Server-side redaction creates persisted EXIF_STRIPPED record and redacted resource
        MvcResult redactRes = mockMvc.perform(post("/api/v1/media/resources/{resourceId}/redact", resourceId)
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"regions\":[{\"x\":0,\"y\":0,\"w\":10,\"h\":10}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EXIF_STRIPPED"))
                .andReturn();

        String redactedId = objectMapper.readTree(redactRes.getResponse().getContentAsString())
                .get("redactedResourceId").asText();

        // OEM factory can now download the server-redacted resource
        mockMvc.perform(get("/api/v1/media/resources/{resourceId}/content", redactedId)
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isOk());
    }

    @Test
    void oemFactoryPortalOverviewEnforcesRbacAndAvoidsGetMutation() throws Exception {
        String tenant = "w49-oem-readonly";

        // Dealer (p7) blocked from OEM factory portal overview
        mockMvc.perform(get("/api/v1/oem-factory/overview")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        // OEM factory (oem_a) gets read-only uninitialized overview without DB side-effect
        mockMvc.perform(get("/api/v1/oem-factory/overview")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.initialized").value(false));

        Integer rows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM oem_factory_portal_state WHERE tenant_id = ?",
                Integer.class, tenant);
        assertThat(rows).isZero();
    }

    @Test
    void fourEyesCheckRejectsNullSecondSignoffWhenRequired() throws Exception {
        String tenant = "w49-four-eyes";
        String claimNo = "WC-W49-NULL-2ND";

        jdbcTemplate.update("""
                        INSERT INTO claim_adjudication_overrides (
                            override_id, tenant_id, claim_id, base_amount, override_delta,
                            reason_code, policy_ref, justification_note, requires_second_signoff,
                            approved_by_user_login_id, second_approved_by_user_login_id, created_at
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                        """,
                "OVR-W49-001", tenant, claimNo, 1000.00, 500.00,
                "HIGH_VALUE_GOODWILL", "P10_FOUR_EYES_OVERRIDE", "High value goodwill",
                true, "UL-P1", null);

        mockMvc.perform(post("/api/v1/guardrails/four-eyes-check")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitterPersonaId\":\"p1\",\"approverPersonaId\":\"p10\",\"claimNo\":\"" + claimNo + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FOUR_EYES_SECOND_SIGNOFF_MISSING"));
    }
}
