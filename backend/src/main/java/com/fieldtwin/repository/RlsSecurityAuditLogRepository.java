package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.RlsSecurityAuditLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RlsSecurityAuditLogRepository extends JpaRepository<RlsSecurityAuditLogEntity, String> {
    List<RlsSecurityAuditLogEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
    java.util.Optional<RlsSecurityAuditLogEntity> findFirstByTenantIdAndProbeTypeOrderByCreatedAtDesc(String tenantId, String probeType);
}
