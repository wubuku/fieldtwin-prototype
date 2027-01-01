package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.RebateLedgerEntryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RebateLedgerRepository extends JpaRepository<RebateLedgerEntryEntity, String> {
    List<RebateLedgerEntryEntity> findByTenantIdOrderByPostingDateAsc(String tenantId);
    List<RebateLedgerEntryEntity> findByTenantIdAndDealerCodeOrderByPostingDateAsc(String tenantId, String dealerCode);
}
