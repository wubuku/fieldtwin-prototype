package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.MobileFieldEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MobileFieldEventRepository extends JpaRepository<MobileFieldEventEntity, String> {
    List<MobileFieldEventEntity> findByTenantIdOrderByEventIdAsc(String tenantId);
}
