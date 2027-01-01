package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.RuleEvaluationLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RuleEvaluationLogRepository extends JpaRepository<RuleEvaluationLogEntity, String> {
    List<RuleEvaluationLogEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
    List<RuleEvaluationLogEntity> findByTenantIdAndDomainTypeOrderByCreatedAtDesc(String tenantId, String domainType);
}
