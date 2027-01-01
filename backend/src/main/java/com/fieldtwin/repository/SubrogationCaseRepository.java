package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.SubrogationCaseEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SubrogationCaseRepository extends JpaRepository<SubrogationCaseEntity, String> {
    List<SubrogationCaseEntity> findByTenantIdOrderByCaseNoAsc(String tenantId);
}
