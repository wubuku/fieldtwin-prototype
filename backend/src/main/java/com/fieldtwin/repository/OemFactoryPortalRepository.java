package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.OemFactoryPortalEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OemFactoryPortalRepository extends JpaRepository<OemFactoryPortalEntity, String> {
    Optional<OemFactoryPortalEntity> findFirstByTenantId(String tenantId);
}
