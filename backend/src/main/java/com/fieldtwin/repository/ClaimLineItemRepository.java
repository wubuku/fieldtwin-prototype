package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.ClaimLineItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClaimLineItemRepository extends JpaRepository<ClaimLineItemEntity, String> {
    List<ClaimLineItemEntity> findByTenantIdAndClaimNoOrderByLineItemIdAsc(String tenantId, String claimNo);
}
