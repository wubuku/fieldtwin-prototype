package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.InventoryItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryItemRepository extends JpaRepository<InventoryItemEntity, String> {
    List<InventoryItemEntity> findByTenantIdOrderByInvItemIdAsc(String tenantId);
}
