package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.UserLoginSecurityGroupEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface UserLoginSecurityGroupRepository extends JpaRepository<UserLoginSecurityGroupEntity, String> {
    List<UserLoginSecurityGroupEntity> findByTenantIdOrderByBindingIdAsc(String tenantId);
}
