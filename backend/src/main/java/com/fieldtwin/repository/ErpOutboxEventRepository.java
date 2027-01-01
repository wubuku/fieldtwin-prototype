package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ErpOutboxEventRepository extends JpaRepository<ErpOutboxEventEntity, String> {
    List<ErpOutboxEventEntity> findByTenantIdOrderByEventIdAsc(String tenantId);
}
