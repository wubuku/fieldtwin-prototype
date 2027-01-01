package com.fieldtwin.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.RevokedJwtTokenEntity;
import com.fieldtwin.repository.RevokedJwtTokenRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Pure-JDK21 PBKDF2-HMAC-SHA256 password hashing & RFC 7519 HS256 JWT token service.
 * Persists revoked `jti` entries in `revoked_jwt_tokens` (PostgreSQL 16 / H2)
 * so logout revocation survives service restarts and horizontal scaling.
 */
@Service
public class JwtTokenService {

    private static final String PBKDF2_ALGO = "PBKDF2WithHmacSHA256";
    private static final int PBKDF2_ITERATIONS = 100_000;
    private static final int PBKDF2_KEY_BITS = 256;
    private static final String HMAC_ALGO = "HmacSHA256";
    private static final Base64.Encoder URL_ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DEC = Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;
    private final RevokedJwtTokenRepository revokedJwtTokenRepository;
    private final byte[] jwtSecretBytes;
    private final long ttlSeconds;
    private final SecureRandom secureRandom = new SecureRandom();

    public record VerifiedClaims(
            String jti,
            String userLoginId,
            String username,
            String tenantId,
            String personaId,
            String partyId,
            List<String> securityGroups,
            long issuedAtEpochSec,
            long expiresAtEpochSec
    ) {}

    public JwtTokenService(
            ObjectMapper objectMapper,
            RevokedJwtTokenRepository revokedJwtTokenRepository,
            @Value("${fieldtwin.auth.jwt-secret:}") String jwtSecret,
            @Value("${fieldtwin.auth.jwt-ttl-seconds:28800}") long ttlSeconds
    ) {
        this.objectMapper = objectMapper;
        this.revokedJwtTokenRepository = revokedJwtTokenRepository;
        if (jwtSecret == null || jwtSecret.isBlank()) {
            byte[] generated = new byte[32];
            new SecureRandom().nextBytes(generated);
            this.jwtSecretBytes = generated;
        } else {
            this.jwtSecretBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        }
        this.ttlSeconds = ttlSeconds;
    }

    public long getTtlSeconds() {
        return ttlSeconds;
    }

    public String hashPassword(String rawPassword) {
        byte[] salt = new byte[16];
        secureRandom.nextBytes(salt);
        byte[] derived = pbkdf2(rawPassword.toCharArray(), salt, PBKDF2_ITERATIONS, PBKDF2_KEY_BITS);
        return "pbkdf2$" + PBKDF2_ITERATIONS + "$"
                + Base64.getEncoder().encodeToString(salt) + "$"
                + Base64.getEncoder().encodeToString(derived);
    }

    public boolean verifyPassword(String rawPassword, String storedHash) {
        if (rawPassword == null || storedHash == null || storedHash.isBlank()) {
            return false;
        }
        String[] parts = storedHash.split("\\$");
        if (parts.length != 4 || !"pbkdf2".equals(parts[0])) {
            return false;
        }
        try {
            int iterations = Integer.parseInt(parts[1]);
            byte[] salt = Base64.getDecoder().decode(parts[2]);
            byte[] expected = Base64.getDecoder().decode(parts[3]);
            byte[] actual = pbkdf2(rawPassword.toCharArray(), salt, iterations, expected.length * 8);
            return MessageDigest.isEqual(expected, actual);
        } catch (Exception ex) {
            return false;
        }
    }

    public String issueToken(
            String userLoginId,
            String username,
            String tenantId,
            String personaId,
            String partyId,
            List<String> securityGroups
    ) {
        long now = Instant.now().getEpochSecond();
        long exp = now + ttlSeconds;
        String jti = UUID.randomUUID().toString();

        Map<String, Object> header = Map.of("alg", "HS256", "typ", "JWT");
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("jti", jti);
        payload.put("sub", userLoginId);
        payload.put("username", username);
        payload.put("tenantId", tenantId);
        payload.put("personaId", personaId.toLowerCase());
        payload.put("partyId", partyId);
        payload.put("securityGroups", securityGroups);
        payload.put("iss", "fieldtwin");
        payload.put("aud", "fieldtwin-api");
        payload.put("iat", now);
        payload.put("exp", exp);

        try {
            String h = URL_ENC.encodeToString(objectMapper.writeValueAsBytes(header));
            String p = URL_ENC.encodeToString(objectMapper.writeValueAsBytes(payload));
            String signingInput = h + "." + p;
            String sig = URL_ENC.encodeToString(hmacSha256(signingInput));
            return signingInput + "." + sig;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign HS256 JWT", ex);
        }
    }

    public Optional<VerifiedClaims> verifyToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.trim().split("\\.");
        if (parts.length != 3) {
            return Optional.empty();
        }
        try {
            String signingInput = parts[0] + "." + parts[1];
            Map<String, Object> header = objectMapper.readValue(
                    URL_DEC.decode(parts[0]),
                    new TypeReference<>() {}
            );
            if (!"HS256".equals(String.valueOf(header.get("alg")))) {
                return Optional.empty();
            }
            byte[] expectedSig = hmacSha256(signingInput);
            byte[] providedSig = URL_DEC.decode(parts[2]);
            if (!MessageDigest.isEqual(expectedSig, providedSig)) {
                return Optional.empty();
            }

            Map<String, Object> payload = objectMapper.readValue(
                    URL_DEC.decode(parts[1]),
                    new TypeReference<>() {}
            );
            if (!"fieldtwin".equals(String.valueOf(payload.get("iss")))
                    || !"fieldtwin-api".equals(String.valueOf(payload.get("aud")))) {
                return Optional.empty();
            }
            long now = Instant.now().getEpochSecond();
            long exp = ((Number) payload.getOrDefault("exp", 0L)).longValue();
            if (exp <= now) {
                return Optional.empty();
            }
            String jti = String.valueOf(payload.getOrDefault("jti", ""));
            if (jti.isBlank() || revokedJwtTokenRepository.existsById(jti)) {
                return Optional.empty();
            }

            List<String> groups = payload.get("securityGroups") instanceof List<?> rawList
                    ? rawList.stream().map(String::valueOf).toList()
                    : List.of();

            return Optional.of(new VerifiedClaims(
                    jti,
                    String.valueOf(payload.get("sub")),
                    String.valueOf(payload.get("username")),
                    String.valueOf(payload.get("tenantId")),
                    String.valueOf(payload.get("personaId")).toLowerCase(),
                    String.valueOf(payload.get("partyId")),
                    groups,
                    ((Number) payload.getOrDefault("iat", 0L)).longValue(),
                    exp
            ));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    @Transactional
    public boolean revokeToken(String token) {
        return verifyToken(token).map(claims -> {
            revokedJwtTokenRepository.deleteByExpiresAtBefore(Instant.now());
            revokedJwtTokenRepository.save(new RevokedJwtTokenEntity(
                    claims.jti(),
                    claims.tenantId(),
                    claims.userLoginId(),
                    Instant.ofEpochSecond(claims.expiresAtEpochSec()),
                    Instant.now()
            ));
            return true;
        }).orElse(false);
    }

    private byte[] pbkdf2(char[] password, byte[] salt, int iterations, int keyBits) {
        try {
            PBEKeySpec spec = new PBEKeySpec(password, salt, iterations, keyBits);
            SecretKeyFactory skf = SecretKeyFactory.getInstance(PBKDF2_ALGO);
            return skf.generateSecret(spec).getEncoded();
        } catch (Exception ex) {
            throw new IllegalStateException("PBKDF2 hashing failed", ex);
        }
    }

    private byte[] hmacSha256(String input) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGO);
            mac.init(new SecretKeySpec(jwtSecretBytes, HMAC_ALGO));
            return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC-SHA256 signing failed", ex);
        }
    }
}
