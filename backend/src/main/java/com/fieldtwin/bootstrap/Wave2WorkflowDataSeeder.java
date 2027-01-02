package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.ChannelAgreementEntity;
import com.fieldtwin.domain.entity.EndUserTicketEntity;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.domain.entity.MobileOfflineQueueEntity;
import com.fieldtwin.domain.entity.OpsElevationSessionEntity;
import com.fieldtwin.domain.entity.PartsCoreBackorderEntity;
import com.fieldtwin.domain.entity.PdiInspectionEntity;
import com.fieldtwin.domain.entity.RmaInspectionEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import com.fieldtwin.domain.entity.SubrogationCaseEntity;
import com.fieldtwin.repository.ChannelAgreementRepository;
import com.fieldtwin.repository.EndUserTicketRepository;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import com.fieldtwin.repository.MobileOfflineQueueRepository;
import com.fieldtwin.repository.OpsElevationSessionRepository;
import com.fieldtwin.repository.PartsCoreBackorderRepository;
import com.fieldtwin.repository.PdiInspectionRepository;
import com.fieldtwin.repository.RmaInspectionRepository;
import com.fieldtwin.repository.SubcontractorAssignmentRepository;
import com.fieldtwin.repository.SubrogationCaseRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Idempotently seeds Wave 2 domain workflow tables (Flyway V3) for the default tenant.
 */
@Component
@Order(2)
public class Wave2WorkflowDataSeeder implements ApplicationRunner {

    private final ChannelAgreementRepository agreementRepo;
    private final ErpOutboxEventRepository outboxRepo;
    private final PdiInspectionRepository pdiRepo;
    private final SubcontractorAssignmentRepository subcontractorRepo;
    private final SubrogationCaseRepository subrogationRepo;
    private final RmaInspectionRepository rmaRepo;
    private final PartsCoreBackorderRepository partsRepo;
    private final EndUserTicketRepository euTicketRepo;
    private final OpsElevationSessionRepository opsRepo;
    private final MobileOfflineQueueRepository mobileRepo;

    public Wave2WorkflowDataSeeder(
            ChannelAgreementRepository agreementRepo,
            ErpOutboxEventRepository outboxRepo,
            PdiInspectionRepository pdiRepo,
            SubcontractorAssignmentRepository subcontractorRepo,
            SubrogationCaseRepository subrogationRepo,
            RmaInspectionRepository rmaRepo,
            PartsCoreBackorderRepository partsRepo,
            EndUserTicketRepository euTicketRepo,
            OpsElevationSessionRepository opsRepo,
            MobileOfflineQueueRepository mobileRepo
    ) {
        this.agreementRepo = agreementRepo;
        this.outboxRepo = outboxRepo;
        this.pdiRepo = pdiRepo;
        this.subcontractorRepo = subcontractorRepo;
        this.subrogationRepo = subrogationRepo;
        this.rmaRepo = rmaRepo;
        this.partsRepo = partsRepo;
        this.euTicketRepo = euTicketRepo;
        this.opsRepo = opsRepo;
        this.mobileRepo = mobileRepo;
    }

    @Override
    public void run(ApplicationArguments args) {
        Instant now = Instant.now();

        if (agreementRepo.count() == 0) {
            ChannelAgreementEntity agr = new ChannelAgreementEntity();
            agr.setAgreementNo("AGR-CA-2026-DLR001");
            agr.setTenantId("blueforce");
            agr.setDealerCode("DLR-001");
            agr.setVersionTag("v2.2");
            agr.setStatus("DRAFT");
            agr.setProvenanceVerified(false);
            agr.setWcbHold(false);
            agr.setForceMajeureCode("FM-2026-AB-COLD");
            agr.setForceMajeureActive(false);
            agr.setUpdatedAt(now);
            agreementRepo.save(agr);
        }
        if (!agreementRepo.existsById("AGR-CA-2027-PH01")) {
            ChannelAgreementEntity fy27 = new ChannelAgreementEntity();
            fy27.setAgreementNo("AGR-CA-2027-PH01");
            fy27.setTenantId("blueforce");
            fy27.setDealerCode("DLR-001");
            fy27.setVersionTag("FY27");
            fy27.setStatus("PENDING_DEALER_REVIEW");
            fy27.setProvenanceVerified(true);
            fy27.setWcbHold(false);
            fy27.setForceMajeureCode("FM-2026-AB-COLD");
            fy27.setForceMajeureActive(false);
            fy27.setUpdatedAt(now);
            agreementRepo.save(fy27);
        }

        if (outboxRepo.count() == 0) {
            ErpOutboxEventEntity e1 = new ErpOutboxEventEntity();
            e1.setEventId("OUTBOX-CM-2026-8839");
            e1.setTenantId("blueforce");
            e1.setEventType("CREDIT_MEMO_POST");
            e1.setAggregateRef("CM-2026-8839");
            e1.setStatus("FAILED_RETRYABLE");
            e1.setRetryCount(5);
            e1.setAmountCad(new BigDecimal("1966.70"));
            e1.setFxRateUsdCad(new BigDecimal("1.3850"));
            e1.setUpdatedAt(now);

            ErpOutboxEventEntity e2 = new ErpOutboxEventEntity();
            e2.setEventId("OUTBOX-AR-2026-1201");
            e2.setTenantId("blueforce");
            e2.setEventType("AR_CREDIT_HOLD");
            e2.setAggregateRef("AR-DLR001-60D");
            e2.setStatus("PENDING");
            e2.setRetryCount(0);
            e2.setAmountCad(new BigDecimal("48200.00"));
            e2.setFxRateUsdCad(new BigDecimal("1.0000"));
            e2.setUpdatedAt(now);
            outboxRepo.saveAll(List.of(e1, e2));
        }

        if (pdiRepo.count() == 0) {
            PdiInspectionEntity pdi = new PdiInspectionEntity();
            pdi.setPdiNo("PDI-2026-UTV-0318");
            pdi.setTenantId("blueforce");
            pdi.setSerialNo("BF-UTV800-2026-0318");
            pdi.setDealerCode("DLR-001");
            pdi.setChecklistCompleted(false);
            pdi.setStatus("INCOMPLETE_BLOCKED");
            pdi.setUpdatedAt(now);
            pdiRepo.save(pdi);
        }

        if (subcontractorRepo.count() == 0) {
            SubcontractorAssignmentEntity sub = new SubcontractorAssignmentEntity();
            sub.setAssignmentId("SUB-ASGN-2026-09");
            sub.setTenantId("blueforce");
            sub.setWorkOrderNo("WO-2026-88412");
            sub.setSerialNo("BF-G100-2024-88412");
            sub.setSubcontractorName("sub_tech_09");
            sub.setStatus("PENDING");
            sub.setUpdatedAt(now);
            subcontractorRepo.save(sub);
        }

        if (subrogationRepo.count() == 0) {
            SubrogationCaseEntity sc = new SubrogationCaseEntity();
            sc.setCaseNo("ARB-2026-0419");
            sc.setTenantId("blueforce");
            sc.setClaimNo("WC-2026-0891");
            sc.setUpstreamOemCode("OEM-B");
            sc.setStatus("DEADLOCK_PENDING");
            sc.setClaimedRecoveryCad(new BigDecimal("1420.00"));
            sc.setCounterOfferCad(new BigDecimal("994.00"));
            sc.setPricingRedactedForOem(true);
            sc.setUpdatedAt(now);
            subrogationRepo.save(sc);
        }

        if (!rmaRepo.existsById("RMA-2026-0318")) {
            RmaInspectionEntity rma = new RmaInspectionEntity();
            rma.setRmaNo("RMA-2026-0318");
            rma.setTenantId("blueforce");
            rma.setClaimNo("WC-2026-0891");
            rma.setSerialNo("ST-4420-SN-8842");
            rma.setDockStatus("DOCK_SCAN_PENDING");
            rma.setLabVerdict("PENDING");
            rma.setUpdatedAt(now);
            rmaRepo.save(rma);
        }
        if (!rmaRepo.existsById("RMA-2026-4392")) {
            RmaInspectionEntity rma2 = new RmaInspectionEntity();
            rma2.setRmaNo("RMA-2026-4392");
            rma2.setTenantId("blueforce");
            rma2.setClaimNo("WC-2026-0891");
            rma2.setSerialNo("ST-4420-SN-8842");
            rma2.setDockStatus("RECEIVED_AT_DOCK");
            rma2.setLabVerdict("INSPECTION_ON_HOLD");
            rma2.setUpdatedAt(now);
            rmaRepo.save(rma2);
        }

        if (partsRepo.count() == 0) {
            PartsCoreBackorderEntity p = new PartsCoreBackorderEntity();
            p.setOrderNo("TRF-2026-0814");
            p.setTenantId("blueforce");
            p.setPartNo("ST-4420-12V");
            p.setDealerCode("DLR-001");
            p.setAogStatus("BACKORDERED");
            p.setCoreRefundStatus("PENDING");
            p.setDebitMemoNo("DM-2026-0087");
            p.setDisputeStatus("NONE");
            p.setUpdatedAt(now);
            partsRepo.save(p);
        }

        if (euTicketRepo.count() == 0) {
            EndUserTicketEntity eu = new EndUserTicketEntity();
            eu.setTicketNo("WO-2026-9914");
            eu.setTenantId("blueforce");
            eu.setSerialNo("BF-G100-2024-88412");
            eu.setScenarioType("IN_WARRANTY");
            eu.setStatus("DISPATCHED");
            eu.setCustodyStatus("PENDING_HANDOVER");
            eu.setUpdatedAt(now);
            euTicketRepo.save(eu);
        }

        if (opsRepo.count() == 0) {
            OpsElevationSessionEntity ops = new OpsElevationSessionEntity();
            ops.setSessionId("TICKET-2026-0412");
            ops.setTenantId("blueforce");
            ops.setOperatorCode("ops_sre_01");
            ops.setMode("READ_ONLY");
            ops.setTtlMinutes(30);
            ops.setStatus("ACTIVE");
            ops.setRevokedOnce(false);
            ops.setUpdatedAt(now);
            opsRepo.save(ops);
        }

        if (mobileRepo.count() == 0) {
            MobileOfflineQueueEntity q1 = new MobileOfflineQueueEntity();
            q1.setQueueId("OF-2026-018");
            q1.setTenantId("blueforce");
            q1.setSerialNo("BF-G100-2024-88412");
            q1.setPartNo("ST-4420-12V");
            q1.setSyncStatus("CONFLICT_409");
            q1.setClientVersion(2);
            q1.setServerVersion(2);
            q1.setUpdatedAt(now);

            MobileOfflineQueueEntity q2 = new MobileOfflineQueueEntity();
            q2.setQueueId("OF-2026-021");
            q2.setTenantId("blueforce");
            q2.setSerialNo("BF-4LTHB7P-2026-00418");
            q2.setPartNo("BF-4LTHB7P-ASM01");
            q2.setSyncStatus("STALE_CONFLICT_412");
            q2.setClientVersion(3);
            q2.setServerVersion(4);
            q2.setUpdatedAt(now);
            mobileRepo.saveAll(List.of(q1, q2));
        }
    }
}
