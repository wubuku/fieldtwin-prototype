package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.MobileOfflineQueueEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MobileOfflineQueueRepository extends JpaRepository<MobileOfflineQueueEntity, String> {
    List<MobileOfflineQueueEntity> findByTenantIdOrderByQueueIdAsc(String tenantId);
}
