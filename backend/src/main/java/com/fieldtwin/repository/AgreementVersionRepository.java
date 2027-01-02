package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.AgreementVersionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AgreementVersionRepository extends JpaRepository<AgreementVersionEntity, String> {
    List<AgreementVersionEntity> findByTenantIdOrderByVersionNoDesc(String tenantId);
    List<AgreementVersionEntity> findByTenantIdAndAgreementNoOrderByVersionNoDesc(String tenantId, String agreementNo);
    Optional<AgreementVersionEntity> findFirstByTenantIdAndAgreementNoAndStatusOrderByVersionNoDesc(
            String tenantId, String agreementNo, String status);
}
