package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.InventoryTransferEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryTransferRepository extends JpaRepository<InventoryTransferEntity, String> {
    List<InventoryTransferEntity> findByTenantIdOrderByUpdatedAtDesc(String tenantId);
}
