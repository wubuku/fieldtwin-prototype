package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.BomInboxCandidateEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BomInboxCandidateRepository extends JpaRepository<BomInboxCandidateEntity, String> {
    List<BomInboxCandidateEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
