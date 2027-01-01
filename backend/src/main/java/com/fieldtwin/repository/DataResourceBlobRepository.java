package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.DataResourceBlobEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DataResourceBlobRepository extends JpaRepository<DataResourceBlobEntity, String> {
}
