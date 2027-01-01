package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.EndUserTicketEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface EndUserTicketRepository extends JpaRepository<EndUserTicketEntity, String> {
    List<EndUserTicketEntity> findByTenantIdOrderByTicketNoAsc(String tenantId);
}
