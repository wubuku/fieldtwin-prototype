package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.TenantEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TenantRepository extends JpaRepository<TenantEntity, String> {
    Optional<TenantEntity> findByTenantCodeIgnoreCase(String tenantCode);
    boolean existsByTenantCodeIgnoreCase(String tenantCode);
}
