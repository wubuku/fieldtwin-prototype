package com.fieldtwin.repository;

import com.fieldtwin.domain.entity.RevokedJwtTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;

public interface RevokedJwtTokenRepository extends JpaRepository<RevokedJwtTokenEntity, String> {
    long deleteByExpiresAtBefore(Instant cutoff);
}
