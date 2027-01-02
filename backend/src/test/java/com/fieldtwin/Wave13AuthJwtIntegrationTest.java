package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.bootstrap.Wave13AuthCredentialSeeder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave13AuthJwtIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void loginIssuesValidJwtBearerPreventsHeaderSpoofingAndRevokesOnLogout() throws Exception {
        // 1. Login as P6 subcontractor (NO PRICING)
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "field.sub@contractor.example",
                                  "password": "%s"
                                }
                                """.formatted(Wave13AuthCredentialSeeder.DEFAULT_DEMO_PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType", is("Bearer")))
                .andExpect(jsonPath("$.authMode", is("JWT_BEARER")))
                .andExpect(jsonPath("$.accessToken", notNullValue()))
                .andExpect(jsonPath("$.user.userLoginId", is("UL-P6-SUB-01")))
                .andExpect(jsonPath("$.user.personaId", is("p6")))
                .andReturn();

        JsonNode body = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = body.get("accessToken").asText();

        // 2. Call /auth/me with Bearer token AND spoofed X-Persona-Id: p1 -> JWT must win (personaId=p6, pricingRedacted=true)
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .header("X-Persona-Id", "p1")
                        .header("X-Tenant-Id", "prairie_ag"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authenticated", is(true)))
                .andExpect(jsonPath("$.authMode", is("JWT_BEARER")))
                .andExpect(jsonPath("$.personaId", is("p6")))
                .andExpect(jsonPath("$.tenantId", is("blueforce")))
                .andExpect(jsonPath("$.pricingRedacted", is(true)));

        // 3. Call /warranty/claims with P6 JWT + spoofed X-Persona-Id: p1 -> server must enforce NO PRICING!
        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("Authorization", "Bearer " + token)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.claims[0].claimedAmountCad").doesNotExist());

        // 4. Logout revokes jti -> subsequent request with same Bearer token returns 401
        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loggedOut", is(true)))
                .andExpect(jsonPath("$.tokenRevoked", is(true)));

        Integer revokedCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM revoked_jwt_tokens", Integer.class);
        org.junit.jupiter.api.Assertions.assertEquals(1, revokedCount, "Revoked JWT jti must be persisted in revoked_jwt_tokens");

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode", is("INVALID_OR_EXPIRED_TOKEN")));
    }

    @Test
    void enforcesFiveStateAccountGuardsAndLockoutAfterFiveWrongPasswords() throws Exception {
        // Pre-seeded LOCKED account -> 423 ACCOUNT_LOCKED
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "locked.user@prairie.example",
                                  "password": "%s"
                                }
                                """.formatted(Wave13AuthCredentialSeeder.DEFAULT_DEMO_PASSWORD)))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.errorCode", is("ACCOUNT_LOCKED")));

        // Pre-seeded DISABLED account -> 403 ACCOUNT_DISABLED
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "disabled.user@prairie.example",
                                  "password": "%s"
                                }
                                """.formatted(Wave13AuthCredentialSeeder.DEFAULT_DEMO_PASSWORD)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("ACCOUNT_DISABLED")));

        // Merge UL-EU-GUEST-01 -> login returns 409 ACCOUNT_MERGED
        jdbcTemplate.update(
                "UPDATE user_logins SET status = 'ACTIVE', superseded_by_user_login_id = NULL "
                        + "WHERE tenant_id = 'blueforce' AND user_login_id = 'UL-EU-GUEST-01'");
        mockMvc.perform(post("/api/v1/identity/logins/UL-EU-GUEST-01/merge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "qr-guest-88412@fieldtwin.local",
                                  "password": "%s"
                                }
                                """.formatted(Wave13AuthCredentialSeeder.DEFAULT_DEMO_PASSWORD)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("ACCOUNT_MERGED")));

        // 4 consecutive wrong passwords -> 401; 5th consecutive wrong password -> 423 ACCOUNT_LOCKED
        for (int i = 1; i <= 4; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {
                                      "username": "warranty.ops@blueforce.example",
                                      "password": "WrongPassword!"
                                    }
                                    """))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.errorCode", is("INVALID_CREDENTIALS")));
        }

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "warranty.ops@blueforce.example",
                                  "password": "WrongPassword!"
                                }
                                """))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.errorCode", is("ACCOUNT_LOCKED")));
    }

    @Test
    void rejectsTamperedJwtAndListsNonSensitiveDemoAccounts() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.bad_sig"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode", is("INVALID_OR_EXPIRED_TOKEN")));

        mockMvc.perform(get("/api/v1/auth/demo-accounts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accounts.length()", greaterThanOrEqualTo(8)))
                .andExpect(jsonPath("$.accounts[0].passwordHash").doesNotExist());
    }
}
