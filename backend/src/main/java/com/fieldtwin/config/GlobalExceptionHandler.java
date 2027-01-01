package com.fieldtwin.config;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.Instant;
import java.util.Map;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, Object>> handleApiException(ApiException ex) {
        return ResponseEntity.status(ex.getStatus()).body(Map.of(
                "errorCode", ex.getErrorCode(),
                "status", ex.getStatus().value(),
                "message", ex.getMessage(),
                "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String msg = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .findFirst()
                .orElse("Invalid request payload");
        return ResponseEntity.badRequest().body(Map.of(
                "errorCode", "VALIDATION_ERROR",
                "status", 400,
                "message", msg,
                "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler({NumberFormatException.class, IllegalArgumentException.class})
    public ResponseEntity<Map<String, Object>> handleBadArgument(RuntimeException ex) {
        return ResponseEntity.badRequest().body(Map.of(
                "errorCode", "INVALID_ARGUMENT",
                "status", 400,
                "message", ex.getMessage() == null ? "Invalid request argument" : ex.getMessage(),
                "timestamp", Instant.now().toString()
        ));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                "errorCode", "DATA_INTEGRITY_CONFLICT",
                "status", 409,
                "message", "Request conflicts with database integrity constraints.",
                "timestamp", Instant.now().toString()
        ));
    }
}
