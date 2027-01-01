package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.StandardRepairTimeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StandardRepairTimeRepository extends JpaRepository<StandardRepairTimeEntity, String> {
    List<StandardRepairTimeEntity> findByTenantIdAndProductCodeOrderBySrtCodeAsc(String tenantId, String productCode);
}
