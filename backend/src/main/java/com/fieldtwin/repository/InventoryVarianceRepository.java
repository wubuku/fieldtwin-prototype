package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.InventoryVarianceEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryVarianceRepository extends JpaRepository<InventoryVarianceEntity, String> {
    List<InventoryVarianceEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
