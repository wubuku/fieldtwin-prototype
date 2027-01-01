package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TelematicsAssetRepository extends JpaRepository<TelematicsAssetEntity, String> {
    List<TelematicsAssetEntity> findByTenantIdOrderBySerialNoAsc(String tenantId);
    List<TelematicsAssetEntity> findByTenantIdAndDealerCodeOrderBySerialNoAsc(String tenantId, String dealerCode);
}
