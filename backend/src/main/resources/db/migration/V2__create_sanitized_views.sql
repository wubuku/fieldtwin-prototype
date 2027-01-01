-- FieldTwin Sanitized Telemetry View for Upstream OEM Isolation (Flyway V2)
-- Masks downstream dealer identity and exact GPS coordinates at the database view boundary.

CREATE OR REPLACE VIEW v_oem_telemetry_sanitized AS
SELECT
    serial_no,
    tenant_id,
    model_name,
    category,
    'MASKED_BY_DISTRIBUTOR' AS dealer_code,
    site_code,
    region_province,
    engine_hours,
    battery_voltage,
    oil_pressure_psi,
    coolant_temp_c,
    telemetry_status,
    active_dtc_code,
    active_dtc_desc,
    geofence_breach
FROM fixed_assets;
