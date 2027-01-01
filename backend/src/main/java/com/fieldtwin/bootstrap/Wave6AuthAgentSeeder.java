package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.AgentRunEntity;
import com.fieldtwin.domain.entity.PartyIdentificationEntity;
import com.fieldtwin.domain.entity.PlatformUserTenantBindingEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.domain.entity.UserLoginSecurityGroupEntity;
import com.fieldtwin.repository.AgentRunRepository;
import com.fieldtwin.repository.PartyIdentificationRepository;
import com.fieldtwin.repository.PlatformUserTenantBindingRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.repository.UserLoginSecurityGroupRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Order(5)
public class Wave6AuthAgentSeeder implements CommandLineRunner {

    private final UserLoginRepository userLoginRepository;
    private final UserLoginSecurityGroupRepository securityGroupRepository;
    private final PartyIdentificationRepository partyIdentificationRepository;
    private final PlatformUserTenantBindingRepository bindingRepository;
    private final AgentRunRepository agentRunRepository;

    public Wave6AuthAgentSeeder(
            UserLoginRepository userLoginRepository,
            UserLoginSecurityGroupRepository securityGroupRepository,
            PartyIdentificationRepository partyIdentificationRepository,
            PlatformUserTenantBindingRepository bindingRepository,
            AgentRunRepository agentRunRepository
    ) {
        this.userLoginRepository = userLoginRepository;
        this.securityGroupRepository = securityGroupRepository;
        this.partyIdentificationRepository = partyIdentificationRepository;
        this.bindingRepository = bindingRepository;
        this.agentRunRepository = agentRunRepository;
    }

    @Override
    public void run(String... args) {
        if (userLoginRepository.count() == 0) {
            UserLoginEntity p1 = new UserLoginEntity();
            p1.setUserLoginId("UL-P1-ADMIN");
            p1.setTenantId("blueforce");
            p1.setPartyId("PARTY-BF-WARRANTY-01");
            p1.setUsername("warranty.ops@blueforce.example");
            p1.setStatus("ACTIVE");
            p1.setPersonaCode("P1");

            UserLoginEntity p6Sub = new UserLoginEntity();
            p6Sub.setUserLoginId("UL-P6-SUB-01");
            p6Sub.setTenantId("blueforce");
            p6Sub.setPartyId("PARTY-SUB-APEX-09");
            p6Sub.setUsername("field.sub@contractor.example");
            p6Sub.setStatus("ACTIVE");
            p6Sub.setPersonaCode("P6");

            UserLoginEntity euGuest = new UserLoginEntity();
            euGuest.setUserLoginId("UL-EU-GUEST-01");
            euGuest.setTenantId("blueforce");
            euGuest.setPartyId("PARTY-EU-SITE14B");
            euGuest.setUsername("qr-guest-88412@fieldtwin.local");
            euGuest.setStatus("ACTIVE");
            euGuest.setPersonaCode("EU");

            UserLoginEntity euCorp = new UserLoginEntity();
            euCorp.setUserLoginId("UL-EU-CORP-01");
            euCorp.setTenantId("blueforce");
            euCorp.setPartyId("PARTY-EU-SITE14B");
            euCorp.setUsername("fleet.lead@site14b.example");
            euCorp.setStatus("ACTIVE");
            euCorp.setPersonaCode("EU");

            userLoginRepository.saveAll(List.of(p1, p6Sub, euGuest, euCorp));
        }

        if (securityGroupRepository.count() == 0) {
            UserLoginSecurityGroupEntity g1 = new UserLoginSecurityGroupEntity();
            g1.setBindingId("ULSG-01");
            g1.setTenantId("blueforce");
            g1.setUserLoginId("UL-P1-ADMIN");
            g1.setSecurityGroupCode("SG_DIST_WARRANTY_ADMIN");
            g1.setScopedPartyId("ORG-BLUEFORCE");

            UserLoginSecurityGroupEntity g2 = new UserLoginSecurityGroupEntity();
            g2.setBindingId("ULSG-02");
            g2.setTenantId("blueforce");
            g2.setUserLoginId("UL-P6-SUB-01");
            g2.setSecurityGroupCode("SG_FIELD_TECH_NO_PRICING");
            g2.setScopedPartyId("DLR-001");

            securityGroupRepository.saveAll(List.of(g1, g2));
        }

        if (partyIdentificationRepository.count() == 0) {
            PartyIdentificationEntity gst = new PartyIdentificationEntity();
            gst.setIdentId("PID-DLR001-GST");
            gst.setTenantId("blueforce");
            gst.setPartyId("DLR-001");
            gst.setPartyIdTypeCode("GST_BN");
            gst.setIdValue("88412-9014-RT0001");
            gst.setEffectiveFrom("2024-01-01");
            gst.setEffectiveThru("2027-12-31");
            gst.setStatus("VALID");

            PartyIdentificationEntity wcb = new PartyIdentificationEntity();
            wcb.setIdentId("PID-DLR001-WCB");
            wcb.setTenantId("blueforce");
            wcb.setPartyId("DLR-001");
            wcb.setPartyIdTypeCode("WCB_ACCOUNT");
            wcb.setIdValue("AB-WCB-2025-99412");
            wcb.setEffectiveFrom("2025-01-01");
            wcb.setEffectiveThru("2026-01-15");
            wcb.setStatus("EXPIRED");

            partyIdentificationRepository.saveAll(List.of(gst, wcb));
        }

        if (bindingRepository.count() == 0) {
            PlatformUserTenantBindingEntity tenantBinding = new PlatformUserTenantBindingEntity();
            tenantBinding.setBindingId("PUTB-TENANT-01");
            tenantBinding.setExternalSsoSub("oidc|auth0|bf-p1-admin");
            tenantBinding.setPlatformRoleCode("TENANT_USER");
            tenantBinding.setTenantId("blueforce");
            tenantBinding.setUserLoginId("UL-P1-ADMIN");

            PlatformUserTenantBindingEntity opsBinding = new PlatformUserTenantBindingEntity();
            opsBinding.setBindingId("PUTB-OPS-01");
            opsBinding.setExternalSsoSub("oidc|auth0|platform-sre-01");
            opsBinding.setPlatformRoleCode("PLATFORM_OPS");
            opsBinding.setTenantId(null);
            opsBinding.setUserLoginId(null);

            bindingRepository.saveAll(List.of(tenantBinding, opsBinding));
        }

        if (agentRunRepository.count() == 0) {
            AgentRunEntity baseline = new AgentRunEntity();
            baseline.setRunId("AGT-RUN-0001");
            baseline.setTenantId("blueforce");
            baseline.setPersonaId("agt");
            baseline.setActionCode("DRAFT_CREATE");
            baseline.setTargetResource("WC-2026-0891");
            baseline.setDecision("ALLOWED_DRAFT");
            baseline.setDetailText("Read-only MCP tool generated structured warranty draft without mutating ledger.");
            agentRunRepository.save(baseline);
        }
    }
}
