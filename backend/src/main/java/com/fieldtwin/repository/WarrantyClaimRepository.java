package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WarrantyClaimRepository extends JpaRepository<WarrantyClaimEntity, String> {
    List<WarrantyClaimEntity> findByTenantIdOrderByClaimNoAsc(String tenantId);
    List<WarrantyClaimEntity> findByTenantIdAndDealerCodeOrderByClaimNoAsc(String tenantId, String dealerCode);
}
