package com.fieldtwin;

import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.MobileFieldEventRepository;
import com.fieldtwin.repository.UserLoginRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.ArrayList;
import java.util.List;

import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave51MobileRbacAndRealnessTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserLoginRepository userLoginRepository;

    @Autowired
    private MobileFieldEventRepository fieldEventRepository;

    private final List<String> createdEventIds = new ArrayList<>();

    @AfterEach
    void cleanup() {
        for (String eventId : createdEventIds) {
            fieldEventRepository.deleteById(eventId);
        }
        createdEventIds.clear();
        UserLoginEntity guest = userLoginRepository.findByTenantIdAndUserLoginId("blueforce", "UL-EU-GUEST-01").orElse(null);
        if (guest != null && !"ACTIVE".equals(guest.getStatus())) {
            guest.setStatus("ACTIVE");
            guest.setSupersededByUserLoginId(null);
            userLoginRepository.save(guest);
        }
    }

    @Test
    void mobileSyncWriteEndpointsEnforceRbacAndIgnoreSpoofedActorRole() throws Exception {
        // Unauthorized personas (p4, p8, oem_a) are rejected with 403 RBAC_PERSONA_DENIED
        mockMvc.perform(post("/api/v1/mobile/queue/drafts")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"queueId\":\"OF-TEST-RBAC\",\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"PM_500H\",\"assetSerial\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        // Authorized persona p6 cannot spoof actorRole=p1 in request body; persisted actorRole must be p6
        String body = mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"PM_500H\",\"assetSerial\":\"BF-G100-2024-88412\",\"actorRole\":\"p1\",\"payloadJson\":\"{}\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actorRole", is("p6")))
                .andReturn()
                .getResponse()
                .getContentAsString();
        int idx = body.indexOf("\"eventId\":\"");
        if (idx >= 0) {
            int start = idx + "\"eventId\":\"".length();
            int end = body.indexOf('"', start);
            if (end > start) {
                createdEventIds.add(body.substring(start, end));
            }
        }
    }

    @Test
    void endUserTicketDispatchAndCustodyEnforceRbac() throws Exception {
        mockMvc.perform(post("/api/v1/end-user/tickets/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scenarioType\":\"IN_WARRANTY\",\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        mockMvc.perform(post("/api/v1/end-user/tickets/WO-2026-9914/custody")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"custodyStatus\":\"CUSTODY_TRANSFERRED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));
    }

    @Test
    void euCannotMergeAdminLoginButCanMergeEuGuestIntoEuCorp() throws Exception {
        // EU trying to merge UL-P1-ADMIN must be blocked with 403 RBAC_PERSONA_DENIED
        mockMvc.perform(post("/api/v1/identity/logins/UL-P1-ADMIN/merge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        // EU merging UL-EU-GUEST-01 into UL-EU-CORP-01 succeeds
        mockMvc.perform(post("/api/v1/identity/logins/UL-EU-GUEST-01/merge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("MERGED")))
                .andExpect(jsonPath("$.supersededByUserLoginId", is("UL-EU-CORP-01")));
    }
}
