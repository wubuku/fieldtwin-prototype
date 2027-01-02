package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.JwtTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave42SessionMobileAndBusinessParityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenService jwtTokenService;

    @Autowired
    private UserLoginRepository userLoginRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void revokedOrSuspendedUserJwtIsRejectedImmediatelyAndP6IsDealerScoped() throws Exception {
        assertTrue(new RequestContext.ContextData("blueforce", "p6").isDealerScoped(),
                "p6 field technician must be dealer-scoped");

        String loginId = "UL-W42-REV-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        UserLoginEntity user = new UserLoginEntity();
        user.setUserLoginId(loginId);
        user.setTenantId("blueforce");
        user.setPartyId("PARTY-W42-TEST");
        user.setUsername("w42_" + loginId.toLowerCase());
        user.setPersonaCode("p5");
        user.setStatus("ACTIVE");
        user.setCreatedAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        userLoginRepository.save(user);

        String token = jwtTokenService.issueToken(
                loginId,
                user.getUsername(),
                "blueforce",
                "p5",
                user.getPartyId(),
                List.of()
        );

        mockMvc.perform(get("/api/v1/pdi/inspections")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        user.setStatus("SUSPENDED");
        user.setUpdatedAt(Instant.now());
        userLoginRepository.save(user);

        mockMvc.perform(get("/api/v1/pdi/inspections")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode", is("ACCOUNT_REVOKED_OR_SUSPENDED")));
    }

    @Test
    void mobileSyncAllPersistsRealWarrantyClaimsAndFieldEventsParseActualPayloadKeys() throws Exception {
        String draftId = "OF-W42-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        mockMvc.perform(post("/api/v1/mobile/queue/drafts")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"queueId\":\"" + draftId + "\",\"serialNo\":\"BF-G100-2024-88412\",\"partNo\":\"ST-4420-12V\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/mobile/queue/sync-all")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.createdClaimNos", hasItem("WC-MOB-" + draftId)));

        Integer claimCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = ?",
                Integer.class, "WC-MOB-" + draftId);
        assertEquals(1, claimCount, "Mobile sync-all must persist a real warranty_claims row");

        MvcResult clockRes = mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"TIME_CLOCK_STOP\",\"assetSerial\":\"BF-G100-2024-88412\",\"payloadJson\":{\"laborHours\":2.5,\"travelHours\":1.25}}"))
                .andExpect(status().isOk())
                .andReturn();
        String clockEventId = objectMapper.readTree(clockRes.getResponse().getContentAsString()).path("eventId").asText();
        BigDecimal storedHours = jdbcTemplate.queryForObject(
                "SELECT hours FROM time_entries WHERE client_submission_id = ?",
                BigDecimal.class, clockEventId);
        assertNotNull(storedHours);
        assertEquals(0, new BigDecimal("3.75").compareTo(storedHours), "laborHours + travelHours must be summed into time_entries.hours");

        MvcResult meterRes = mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"METER_SWAP_OCR\",\"assetSerial\":\"BF-G100-2024-88412\",\"payloadJson\":{\"oldMeterHours\":1842.4,\"newMeterHours\":1910.5}}"))
                .andExpect(status().isOk())
                .andReturn();
        String meterEventId = objectMapper.readTree(meterRes.getResponse().getContentAsString()).path("eventId").asText();
        BigDecimal storedMeter = jdbcTemplate.queryForObject(
                "SELECT meter_value FROM fixed_asset_meters WHERE client_submission_id = ?",
                BigDecimal.class, meterEventId);
        assertNotNull(storedMeter);
        assertEquals(0, new BigDecimal("1910.5").compareTo(storedMeter), "newMeterHours must persist into fixed_asset_meters.meter_value");
    }

    @Test
    void p10RecallEscalateRma4392AndDebitMemoDisputeWriteRealTargetRecords() throws Exception {
        // P10 Escalate Recall writes ESCALATED_TO_P4_RECALL + communication_events
        mockMvc.perform(post("/api/v1/lots/LOT-2026-ST44-B09/escalate-recall")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Wave 42 failure spike\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ackStatus", is("ESCALATED_TO_P4_RECALL")));

        // P5 cannot call escalate-recall -> 403
        mockMvc.perform(post("/api/v1/lots/LOT-2026-ST44-B09/escalate-recall")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isForbidden());

        // P11 Lab verdict writes to real RMA-2026-4392 row
        mockMvc.perform(post("/api/v1/rma/inspections/RMA-2026-4392/lab")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"labVerdict\":\"NO_FAULT_FOUND\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rmaNo", is("RMA-2026-4392")))
                .andExpect(jsonPath("$.labVerdict", is("NO_FAULT_FOUND")));

        // P12 Debit Memo Dispute accepts DM-2026-0087 directly and updates settlement_documents
        mockMvc.perform(post("/api/v1/parts/backorders/DM-2026-0087/dispute")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"UPS POD verified for DM-2026-0087\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debitMemoNo", is("DM-2026-0087")))
                .andExpect(jsonPath("$.disputeStatus", is("DISPUTED")));

        String docStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM settlement_documents WHERE tenant_id = 'blueforce' AND doc_no = 'DM-2026-0087'",
                String.class);
        assertEquals("POSTED", docStatus, "append-only debit-memo source row must remain immutable");
        String disputeStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM settlement_documents WHERE tenant_id = 'blueforce' AND doc_no = 'DISP-2026-0087' AND reference_no = 'DM-2026-0087'",
                String.class);
        assertEquals("DISPUTED", disputeStatus, "dispute must append a DISPUTED settlement marker without mutating DM-2026-0087");
    }

    @Test
    void rebatesHouseAccountCarveoutDoesNotDoubleCountOrIncrementWholegoodsUnits() throws Exception {
        MvcResult beforeRes = mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode before = objectMapper.readTree(beforeRes.getResponse().getContentAsString());
        BigDecimal beforeQualified = before.path("qualifiedVolumeCad").decimalValue();
        BigDecimal beforeCarveout = before.path("carveoutAdjustmentCad").decimalValue();
        Integer unitsBefore = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_units FROM annual_quotas WHERE tenant_id = 'blueforce' ORDER BY period_start DESC LIMIT 1",
                Integer.class);

        mockMvc.perform(post("/api/v1/rebates/ledger")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"invoiceNo\":\"INV-W42-CARVE-01\",\"track\":\"WHOLEGOODS_FY26\",\"descriptionZh\":\"直营大客户剥离测试\",\"amountCad\":50000.00,\"houseAccountCarveout\":true}"))
                .andExpect(status().isCreated());

        MvcResult afterRes = mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode after = objectMapper.readTree(afterRes.getResponse().getContentAsString());
        assertEquals(0, beforeQualified.compareTo(after.path("qualifiedVolumeCad").decimalValue()),
                "House-account carveout must NOT inflate qualifiedVolumeCad");
        assertEquals(0, beforeCarveout.add(new BigDecimal("50000.00")).compareTo(after.path("carveoutAdjustmentCad").decimalValue()),
                "House-account carveout must only add to carveoutAdjustmentCad");

        Integer unitsAfter = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_units FROM annual_quotas WHERE tenant_id = 'blueforce' ORDER BY period_start DESC LIMIT 1",
                Integer.class);
        assertEquals(unitsBefore, unitsAfter, "Carveout ledger entry must not increment ytd_qualifying_units");
    }
}
