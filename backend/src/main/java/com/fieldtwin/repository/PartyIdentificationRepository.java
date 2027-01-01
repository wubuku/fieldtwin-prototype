package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.PartyIdentificationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PartyIdentificationRepository extends JpaRepository<PartyIdentificationEntity, String> {
    List<PartyIdentificationEntity> findByTenantIdOrderByIdentIdAsc(String tenantId);
}
