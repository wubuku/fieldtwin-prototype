package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.RmaInspectionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RmaInspectionRepository extends JpaRepository<RmaInspectionEntity, String> {
    List<RmaInspectionEntity> findByTenantIdOrderByRmaNoAsc(String tenantId);
}
