package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.ChannelAgreementEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChannelAgreementRepository extends JpaRepository<ChannelAgreementEntity, String> {
    List<ChannelAgreementEntity> findByTenantIdOrderByAgreementNoAsc(String tenantId);
}
