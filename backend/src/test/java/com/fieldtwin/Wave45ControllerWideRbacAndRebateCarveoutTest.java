package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave45ControllerWideRbacAndRebateCarveoutTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void settlementReverseBlocksNoPricingAndUnauthorizedPersonas() throws Exception {
        mockMvc.perform(post("/api/v1/settlements/CM-2026-4418/reverse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("NO_PRICING_LEDGER_DENIED"));

        mockMvc.perform(post("/api/v1/settlements/CM-2026-4418/reverse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
    }

    @Test
    void erpOutboxReconcileAndClaimNoteBlockUnauthorizedPersonas() throws Exception {
        mockMvc.perform(post("/api/v1/finance/outbox/reconcile-all")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(patch("/api/v1/guardrails/claims/WC-2026-0891/note")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .header("If-Match", "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"unauthorized\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
    }

    @Test
    void catalogLotBomInventoryAndRedactionEndpointsEnforceRbac() throws Exception {
        mockMvc.perform(post("/api/v1/products/BF-4LTHB7P/ecn-cutover")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/lots/LOT-2026-ST44-B09/recall")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"published\":true}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/products/bom-inbox/BOM-CAND-001/decide")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/inventory/variances")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/inventory/transfers")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\":1}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/media/resources/DR-PHOTO-0891/redact")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
    }

    @Test
    void freshTenantRebateCarveoutDoesNotInflateAnnualQuotaInsert() throws Exception {
        String freshTenant = "wave45-quota-tenant";
        jdbcTemplate.update("DELETE FROM annual_quotas WHERE tenant_id = ?", freshTenant);
        jdbcTemplate.update("DELETE FROM sales_transactions WHERE tenant_id = ?", freshTenant);

        mockMvc.perform(post("/api/v1/rebates/ledger")
                        .header("X-Tenant-Id", freshTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "invoiceNo": "INV-W45-CARVEOUT-01",
                                  "track": "WHOLEGOODS_FY26",
                                  "descriptionZh": "直采大客户剔除测试",
                                  "descriptionEn": "House account carveout test",
                                  "amountCad": 50000.00,
                                  "houseAccountCarveout": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.houseAccountCarveout").value(true));

        Map<String, Object> quotaRow = jdbcTemplate.queryForMap(
                "SELECT ytd_qualifying_amount, ytd_qualifying_units, current_parts_stock_amount FROM annual_quotas WHERE tenant_id = ?",
                freshTenant);
        assertThat(new BigDecimal(String.valueOf(quotaRow.get("ytd_qualifying_amount"))))
                .isEqualByComparingTo("0.00");
        assertThat(((Number) quotaRow.get("ytd_qualifying_units")).intValue()).isEqualTo(0);
        assertThat(new BigDecimal(String.valueOf(quotaRow.get("current_parts_stock_amount"))))
                .isEqualByComparingTo("0.00");
    }
}
