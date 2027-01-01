package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.MediaRedactionRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MediaRedactionRecordRepository extends JpaRepository<MediaRedactionRecordEntity, String> {
    List<MediaRedactionRecordEntity> findByTenantIdOrderByCreatedAtDesc(String tenantId);
}
