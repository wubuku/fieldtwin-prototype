package com.fieldtwin;

import com.fieldtwin.domain.entity.InventoryItemEntity;
import com.fieldtwin.repository.InventoryItemRepository;
import com.fieldtwin.repository.PartsCoreBackorderRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.UserLoginRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave52TenantAuthAuditAndMultiLineReplenishmentTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private UserLoginRepository userLoginRepository;

    @Autowired
    private InventoryItemRepository inventoryItemRepository;

    @Autowired
    private PartsCoreBackorderRepository partsCoreBackorderRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        for (String tenantCode : List.of("w52login", "w52short")) {
            userLoginRepository.findById("UL-" + tenantCode.toUpperCase() + "-P9-ADMIN")
                    .ifPresent(userLoginRepository::delete);
            jdbcTemplate.update("DELETE FROM product_line_module_profiles WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM uom_conversions_dated WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM facility_assocs WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM facility_contact_mechs WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM facility_parties WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM facility_locations WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM facilities WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM party_external_aliases WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM party_contact_mechs WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM contact_mechs WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM geo_assocs WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM geos WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM party_roles WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM parties WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM identity_masking_policies WHERE tenant_id = ?", tenantCode);
            jdbcTemplate.update("DELETE FROM tenant_module_entitlements WHERE tenant_id = ?", tenantCode);
            tenantRepository.findById(tenantCode).ifPresent(tenantRepository::delete);
        }
        inventoryItemRepository.findById("INV-W52-DEFICIT-2").ifPresent(inventoryItemRepository::delete);
        partsCoreBackorderRepository.findById("PO-REPL-2026-0412-L2").ifPresent(partsCoreBackorderRepository::delete);
    }

    @Test
    void createTenantProvisionsLoginableP9AdminWithPbkdf2Hash() throws Exception {
        mockMvc.perform(post("/api/v1/tenants")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tenantCode": "w52short",
                                  "brandNameZh": "短密码拒绝测试",
                                  "initialAdminPassword": "short"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_INITIAL_PASSWORD"));

        mockMvc.perform(post("/api/v1/tenants")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tenantCode": "w52login",
                                  "brandNameZh": "波次52登录测试租户",
                                  "brandNameEn": "Wave 52 Login Tenant",
                                  "businessMode": "DEALER_OPERATOR",
                                  "preset": "utv_dealer",
                                  "initialAdminPassword": "Wave52#Login!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.initialAdminLoginId").value("UL-W52LOGIN-P9-ADMIN"))
                .andExpect(jsonPath("$.initialAdminUsername").value("admin@w52login.example"))
                .andExpect(jsonPath("$.initialAdminPasswordProvisioned").value(true));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "admin@w52login.example",
                                  "password": "Wave52#Login!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken", notNullValue()))
                .andExpect(jsonPath("$.user.tenantId").value("w52login"))
                .andExpect(jsonPath("$.user.personaId").value("p9"));
    }

    @Test
    void auditLogsRlsProbeAndAgentRunsEnforceRbac() throws Exception {
        mockMvc.perform(get("/api/v1/guardrails/audit-logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/guardrails/rls-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(get("/api/v1/agent/runs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(get("/api/v1/guardrails/audit-logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/agent/runs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "agt"))
                .andExpect(status().isOk());
    }

    @Test
    void minMaxReplenishmentPersistsEveryDeficitInventoryLine() throws Exception {
        InventoryItemEntity secondDeficit = new InventoryItemEntity();
        secondDeficit.setInvItemId("INV-W52-DEFICIT-2");
        secondDeficit.setTenantId("blueforce");
        secondDeficit.setFacilityCode("FAC-EDM-CENTRAL");
        secondDeficit.setOwnerPartyCode("DLR-001");
        secondDeficit.setProductCode("FLT-FUEL-W52");
        secondDeficit.setQoh(new BigDecimal("1"));
        secondDeficit.setAtp(new BigDecimal("1"));
        secondDeficit.setMinStockThreshold(new BigDecimal("4"));
        secondDeficit.setUnitCostCad(new BigDecimal("55.00"));
        secondDeficit.setUpdatedAt(Instant.now());
        inventoryItemRepository.save(secondDeficit);

        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistedLineCount").value(2))
                .andExpect(jsonPath("$.persistedOrderNos", hasSize(2)))
                .andExpect(jsonPath("$.persistedOrderNos", hasItem("PO-REPL-2026-0412")))
                .andExpect(jsonPath("$.persistedOrderNos", hasItem("PO-REPL-2026-0412-L2")));

        mockMvc.perform(get("/api/v1/parts/backorders")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].orderNo", hasItem("PO-REPL-2026-0412-L2")));
    }
}
