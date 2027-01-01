package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.PdiInspectionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PdiInspectionRepository extends JpaRepository<PdiInspectionEntity, String> {
    List<PdiInspectionEntity> findByTenantIdOrderByPdiNoAsc(String tenantId);
}
