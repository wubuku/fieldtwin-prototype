package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.ProductLotEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductLotRepository extends JpaRepository<ProductLotEntity, String> {
    List<ProductLotEntity> findByTenantIdOrderByLotCodeAsc(String tenantId);
}
