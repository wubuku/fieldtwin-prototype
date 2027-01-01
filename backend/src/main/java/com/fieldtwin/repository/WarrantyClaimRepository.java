package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WarrantyClaimRepository extends JpaRepository<WarrantyClaimEntity, String> {
    List<WarrantyClaimEntity> findByTenantIdOrderByClaimNoAsc(String tenantId);
    List<WarrantyClaimEntity> findByTenantIdAndDealerCodeOrderByClaimNoAsc(String tenantId, String dealerCode);
    Optional<WarrantyClaimEntity> findByTenantIdAndClientSubmissionId(String tenantId, String clientSubmissionId);
}
