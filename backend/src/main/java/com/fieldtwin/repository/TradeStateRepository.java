package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.TradeStateEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TradeStateRepository extends JpaRepository<TradeStateEntity, String> {
    Optional<TradeStateEntity> findFirstByTenantId(String tenantId);
}
