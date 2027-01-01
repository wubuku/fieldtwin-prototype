package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.UserLoginEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserLoginRepository extends JpaRepository<UserLoginEntity, String> {
    List<UserLoginEntity> findByTenantIdOrderByUserLoginIdAsc(String tenantId);
    Optional<UserLoginEntity> findByTenantIdAndUserLoginId(String tenantId, String userLoginId);
    Optional<UserLoginEntity> findByUsernameIgnoreCase(String username);
    Optional<UserLoginEntity> findByTenantIdAndUsernameIgnoreCase(String tenantId, String username);
}
