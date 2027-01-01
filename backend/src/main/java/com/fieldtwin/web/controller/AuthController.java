package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.domain.entity.UserLoginSecurityGroupEntity;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.repository.UserLoginSecurityGroupRepository;
import com.fieldtwin.service.JwtTokenService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Wave 13: Real username/password authentication against `user_logins`
 * with 5-state lifecycle enforcement, PBKDF2-HMAC-SHA256 verification,
 * lockout after 5 consecutive failures, HS256 JWT issuance, and logout revocation.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final int MAX_FAILED_ATTEMPTS = 5;

    private final UserLoginRepository userLoginRepository;
    private final UserLoginSecurityGroupRepository securityGroupRepository;
    private final JwtTokenService jwtTokenService;
    private final boolean allowDemoHeaders;

    public AuthController(
            UserLoginRepository userLoginRepository,
            UserLoginSecurityGroupRepository securityGroupRepository,
            JwtTokenService jwtTokenService,
            @Value("${fieldtwin.auth.allow-demo-headers:true}") boolean allowDemoHeaders
    ) {
        this.userLoginRepository = userLoginRepository;
        this.securityGroupRepository = securityGroupRepository;
        this.jwtTokenService = jwtTokenService;
        this.allowDemoHeaders = allowDemoHeaders;
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, Object> body) {
        String username = body.get("username") != null ? String.valueOf(body.get("username")).trim() : "";
        String password = body.get("password") != null ? String.valueOf(body.get("password")) : "";
        String requestedTenant = body.get("tenantId") != null ? String.valueOf(body.get("tenantId")).trim() : "";

        if (username.isBlank() || password.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CREDENTIALS_REQUIRED",
                    "Username and password are required.");
        }

        Optional<UserLoginEntity> loginOpt = requestedTenant.isBlank()
                ? userLoginRepository.findByUsernameIgnoreCase(username)
                : userLoginRepository.findByTenantIdAndUsernameIgnoreCase(requestedTenant, username);

        UserLoginEntity login = loginOpt.orElseThrow(() ->
                new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Invalid username or password."));

        String status = login.getStatus() == null ? "" : login.getStatus().trim().toUpperCase();
        switch (status) {
            case "LOCKED" -> throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED",
                    "Account " + login.getUsername() + " is LOCKED (5-state security guard).");
            case "DISABLED", "SUSPENDED" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED",
                    "Account " + login.getUsername() + " is " + status + " and cannot sign in.");
            case "MERGED" -> throw new ApiException(HttpStatus.CONFLICT, "ACCOUNT_MERGED",
                    "Account " + login.getUsername() + " was MERGED into " + login.getSupersededByUserLoginId() + ".");
            case "PENDING_VERIFICATION" -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_PENDING",
                    "Account " + login.getUsername() + " is pending verification.");
            case "ACTIVE" -> { /* allowed */ }
            default -> throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_STATUS_INVALID",
                    "Account status does not permit login: " + status);
        }

        if (!jwtTokenService.verifyPassword(password, login.getPasswordHash())) {
            int nextAttempts = login.getFailedLoginAttempts() + 1;
            login.setFailedLoginAttempts(nextAttempts);
            login.setUpdatedAt(Instant.now());
            if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
                login.setStatus("LOCKED");
            }
            userLoginRepository.save(login);
            if ("LOCKED".equals(login.getStatus())) {
                throw new ApiException(HttpStatus.LOCKED, "ACCOUNT_LOCKED",
                        "Account locked after " + MAX_FAILED_ATTEMPTS + " consecutive failed attempts.");
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                    "Invalid username or password (" + nextAttempts + "/" + MAX_FAILED_ATTEMPTS + " attempts).");
        }

        login.setFailedLoginAttempts(0);
        login.setLastLoginAt(Instant.now());
        login.setUpdatedAt(Instant.now());
        userLoginRepository.save(login);

        List<String> groups = securityGroupRepository.findByTenantIdOrderByBindingIdAsc(login.getTenantId())
                .stream()
                .filter(g -> login.getUserLoginId().equals(g.getUserLoginId()))
                .map(UserLoginSecurityGroupEntity::getSecurityGroupCode)
                .toList();

        String normalizedPersona = login.getPersonaCode().toLowerCase();
        String token = jwtTokenService.issueToken(
                login.getUserLoginId(),
                login.getUsername(),
                login.getTenantId(),
                normalizedPersona,
                login.getPartyId(),
                groups
        );

        Map<String, Object> userDto = new LinkedHashMap<>();
        userDto.put("userLoginId", login.getUserLoginId());
        userDto.put("username", login.getUsername());
        userDto.put("tenantId", login.getTenantId());
        userDto.put("personaId", normalizedPersona);
        userDto.put("partyId", login.getPartyId());
        userDto.put("status", login.getStatus());
        userDto.put("securityGroups", groups);
        userDto.put("lastLoginAt", login.getLastLoginAt().toString());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("accessToken", token);
        resp.put("tokenType", "Bearer");
        resp.put("expiresInSeconds", jwtTokenService.getTtlSeconds());
        resp.put("authMode", "JWT_BEARER");
        resp.put("user", userDto);
        return resp;
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        RequestContext.ContextData ctx = RequestContext.current();
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("authenticated", ctx.isJwtAuthenticated());
        resp.put("authMode", ctx.authMode());
        resp.put("allowDemoHeaders", allowDemoHeaders);
        resp.put("tenantId", ctx.tenantId());
        resp.put("personaId", ctx.personaId());
        resp.put("userLoginId", ctx.userLoginId());
        resp.put("username", ctx.username());
        resp.put("pricingRedacted", ctx.isNoPricingPersona());
        return resp;
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        boolean revoked = false;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            revoked = jwtTokenService.revokeToken(authHeader.substring("Bearer ".length()).trim());
        }
        return Map.of(
                "loggedOut", true,
                "tokenRevoked", revoked,
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/demo-accounts")
    public Map<String, Object> listDemoAccounts() {
        if (!allowDemoHeaders) {
            throw new ApiException(HttpStatus.FORBIDDEN, "DEMO_ACCOUNTS_DISABLED",
                    "Demo accounts listing is disabled in strict JWT production mode.");
        }
        List<Map<String, Object>> accounts = userLoginRepository.findAll().stream()
                .sorted((a, b) -> a.getUserLoginId().compareTo(b.getUserLoginId()))
                .map(u -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("userLoginId", u.getUserLoginId());
                    item.put("username", u.getUsername());
                    item.put("tenantId", u.getTenantId());
                    item.put("personaId", u.getPersonaCode().toLowerCase());
                    item.put("status", u.getStatus());
                    return item;
                })
                .toList();

        return Map.of(
                "allowDemoHeaders", allowDemoHeaders,
                "accounts", accounts
        );
    }
}
