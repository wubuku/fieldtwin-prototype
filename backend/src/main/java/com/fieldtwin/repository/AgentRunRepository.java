package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.AgentRunEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AgentRunRepository extends JpaRepository<AgentRunEntity, String> {
    List<AgentRunEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
