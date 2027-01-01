package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.OpsElevationSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OpsElevationSessionRepository extends JpaRepository<OpsElevationSessionEntity, String> {
    List<OpsElevationSessionEntity> findByTenantIdOrderBySessionIdAsc(String tenantId);
}
