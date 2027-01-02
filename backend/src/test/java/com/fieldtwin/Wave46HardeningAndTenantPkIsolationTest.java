package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave46HardeningAndTenantPkIsolationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void channelFinanceAndRebateLedgerEnforceRbac() throws Exception {
        for (String persona : new String[]{"p5", "p7", "p12", "eu"}) {
            mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", persona)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"dealerCode\":\"DLR-001\",\"amountCad\":100.00}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

            mockMvc.perform(post("/api/v1/finance/credit-hold")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", persona)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"dealerCode\":\"DLR-001\",\"creditHold\":true}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

            mockMvc.perform(post("/api/v1/rebates/ledger")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", persona)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "invoiceNo": "INV-W46-DENY",
                                      "track": "WHOLEGOODS_FY26",
                                      "descriptionZh": "RBAC denial probe",
                                      "descriptionEn": "RBAC denial probe",
                                      "amountCad": 1000
                                    }
                                    """))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
        }
    }

    @Test
    void tradeOrderLinkModeAndPartsEndpointsEnforceRbac() throws Exception {
        for (String persona : new String[]{"eu", "p4", "p9", "p11"}) {
            mockMvc.perform(post("/api/v1/trade/order-links/mode")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", persona)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"linkType\":\"BACK_TO_BACK\"}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
        }

        for (String persona : new String[]{"p4", "p6", "p8", "p11", "eu"}) {
            mockMvc.perform(post("/api/v1/parts/replenishment")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", persona)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
        }

        mockMvc.perform(post("/api/v1/parts/stock-covenant")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"enabled\":true}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
    }

    @Test
    void telemetryDispatchUsesTenantPrefixedIdsAcrossTenants() throws Exception {
        String alphaTenant = "wave46-isolation-alpha";
        String bravoTenant = "wave46-isolation-bravo";
        String alphaSerial = "W46-ISO-ALPHA-01";
        String bravoSerial = "W46-ISO-BRAVO-01";
        cleanTelemetryFixture();
        insertTelemetryAsset(alphaTenant, alphaSerial);
        insertTelemetryAsset(bravoTenant, bravoSerial);

        MvcResult alphaResult = mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", alphaTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"" + alphaSerial + "\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warrantyClaimPersisted").value(true))
                .andReturn();
        MvcResult bravoResult = mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", bravoTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"" + bravoSerial + "\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warrantyClaimPersisted").value(true))
                .andReturn();

        String alphaClaimNo = objectMapper.readTree(alphaResult.getResponse().getContentAsString())
                .path("claimNo").asText();
        String bravoClaimNo = objectMapper.readTree(bravoResult.getResponse().getContentAsString())
                .path("claimNo").asText();
        assertThat(alphaClaimNo).startsWith("WC-GPS-2026-WAVE46ISOLAT-");
        assertThat(bravoClaimNo).startsWith("WC-GPS-2026-WAVE46ISOLAT-");
        assertThat(alphaClaimNo).isNotEqualTo(bravoClaimNo);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT tenant_id FROM warranty_claims WHERE claim_no = ?", String.class, alphaClaimNo))
                .isEqualTo(alphaTenant);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT tenant_id FROM warranty_claims WHERE claim_no = ?", String.class, bravoClaimNo))
                .isEqualTo(bravoTenant);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT dispatched_claim_no FROM fixed_assets WHERE tenant_id = ? AND serial_no = ?",
                String.class, alphaTenant, alphaSerial)).isEqualTo(alphaClaimNo);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT dispatched_claim_no FROM fixed_assets WHERE tenant_id = ? AND serial_no = ?",
                String.class, bravoTenant, bravoSerial)).isEqualTo(bravoClaimNo);
    }

    @AfterEach
    void cleanTelemetryFixture() {
        String alphaTenant = "wave46-isolation-alpha";
        String bravoTenant = "wave46-isolation-bravo";
        jdbcTemplate.update("DELETE FROM telematics_snapshots WHERE tenant_id IN (?, ?)", alphaTenant, bravoTenant);
        jdbcTemplate.update("DELETE FROM telematics_alarms WHERE tenant_id IN (?, ?)", alphaTenant, bravoTenant);
        jdbcTemplate.update("DELETE FROM warranty_claims WHERE tenant_id IN (?, ?)", alphaTenant, bravoTenant);
        jdbcTemplate.update("DELETE FROM fixed_assets WHERE tenant_id IN (?, ?)", alphaTenant, bravoTenant);
    }

    @Test
    void oemBlockedFromUnredactedClaimScopedMediaDownload() throws Exception {
        String clientSubId = "W46-UNREDACTED-SUB-" + System.nanoTime();
        MvcResult uploadRes = mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "resourceScope": "CLAIM_SCOPED",
                                  "resourceName": "raw_claim_w46.jpg",
                                  "mimeType": "image/jpeg",
                                  "exifStripped": false,
                                  "clientSubmissionId": "%s"
                                }
                                """.formatted(clientSubId)))
                .andExpect(status().isCreated())
                .andReturn();

        String resourceId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .path("resourceId").asText();

        mockMvc.perform(get("/api/v1/media/resources/{id}", resourceId)
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("REDACTION_REQUIRED"));

        mockMvc.perform(get("/api/v1/media/resources/{id}/content", resourceId)
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("REDACTION_REQUIRED"));

        mockMvc.perform(get("/api/v1/media/resources/{id}", resourceId)
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
    }

    private void insertTelemetryAsset(String tenantId, String serialNo) {
        jdbcTemplate.update("""
                        INSERT INTO fixed_assets (
                            serial_no, tenant_id, model_name, category, dealer_code, site_code,
                            site_name_zh, site_name_en, region_province, gps_lat, gps_lng,
                            engine_hours, battery_voltage, oil_pressure_psi, coolant_temp_c,
                            telemetry_status, active_dtc_code, active_dtc_desc, geofence_breach,
                            recovery_work_order_no, dispatched_claim_no
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                        """,
                serialNo, tenantId, "Wave 46 Isolation Asset", "LIGHT_TOWER",
                "DLR-001", "SITE-W46", "Wave 46 Site", "Wave 46 Site", "CA-AB",
                53.5461, -113.4938, 120.5, 12.6, 42.0, 78.0,
                "ONLINE", "DTC-P0101", "Wave 46 isolation probe", false, null, null);
    }
}
