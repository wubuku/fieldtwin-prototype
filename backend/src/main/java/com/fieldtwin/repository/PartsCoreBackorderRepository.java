package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.PartsCoreBackorderEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PartsCoreBackorderRepository extends JpaRepository<PartsCoreBackorderEntity, String> {
    List<PartsCoreBackorderEntity> findByTenantIdOrderByOrderNoAsc(String tenantId);
}
