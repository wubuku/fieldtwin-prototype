package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SubcontractorAssignmentRepository extends JpaRepository<SubcontractorAssignmentEntity, String> {
    List<SubcontractorAssignmentEntity> findByTenantIdOrderByAssignmentIdAsc(String tenantId);
}
