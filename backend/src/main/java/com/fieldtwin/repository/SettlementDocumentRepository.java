package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SettlementDocumentRepository extends JpaRepository<SettlementDocumentEntity, String> {
    List<SettlementDocumentEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
