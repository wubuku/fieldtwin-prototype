package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.ProductAssocEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductAssocRepository extends JpaRepository<ProductAssocEntity, String> {
    List<ProductAssocEntity> findByTenantIdAndParentProductCodeOrderByCalloutCodeAsc(String tenantId, String parentProductCode);
}
