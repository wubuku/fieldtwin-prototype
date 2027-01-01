package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.TelematicsAlarmEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TelematicsAlarmRepository extends JpaRepository<TelematicsAlarmEntity, String> {
    List<TelematicsAlarmEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
