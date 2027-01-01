package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.DataResourceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DataResourceRepository extends JpaRepository<DataResourceEntity, String> {
    List<DataResourceEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
    Optional<DataResourceEntity> findByTenantIdAndClientSubmissionId(String tenantId, String clientSubmissionId);
}
