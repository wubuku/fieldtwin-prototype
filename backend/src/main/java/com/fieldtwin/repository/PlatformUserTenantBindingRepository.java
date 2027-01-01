package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.PlatformUserTenantBindingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PlatformUserTenantBindingRepository extends JpaRepository<PlatformUserTenantBindingEntity, String> {
    List<PlatformUserTenantBindingEntity> findByPlatformRoleCodeOrderByBindingIdAsc(String platformRoleCode);
    List<PlatformUserTenantBindingEntity> findAllByOrderByBindingIdAsc();
}
