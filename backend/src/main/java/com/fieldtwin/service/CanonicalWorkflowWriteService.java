package com.fieldtwin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.InventoryVarianceEntity;
import com.fieldtwin.domain.entity.MobileFieldEventEntity;
import com.fieldtwin.domain.entity.PdiInspectionEntity;
import com.fieldtwin.domain.entity.RmaInspectionEntity;
import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 24: writes real business operations into canonical V6 tables that were previously
 * seed-only (work_efforts, fixed_asset_maints, asset_warranty_coverages, time_entries,
 * work_effort_party_assignments, return/shipment/receipt tables, inventory ledgers, erp_sync_outbox).
 */
@Service
public class CanonicalWorkflowWriteService {

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public CanonicalWorkflowWriteService(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    private String mk(String raw, int maxLen) {
        String id = raw == null ? "X" : raw.replaceAll("[^A-Za-z0-9_-]", "_");
        return id.length() > maxLen ? id.substring(0, maxLen) : id;
    }

    private String shortId(String prefix) {
        return mk(prefix + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), 64);
    }

    private boolean exists(String table, String idCol, String id) {
        String sql = "SELECT COUNT(*) FROM " + table + " WHERE " + idCol + " = ?";
        Integer c = jdbc.queryForObject(sql, Integer.class, id);
        return c != null && c > 0;
    }

    private int nextSeq(String table, String idCol, String whereCol, String whereVal) {
        Integer c = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE " + whereCol + " = ?", Integer.class, whereVal);
        return (c == null ? 0 : c) + 1;
    }

    public void recordPdiSubmitted(PdiInspectionEntity pdi, String personaId) {
        Timestamp now = Timestamp.from(Instant.now());
        Date today = Date.valueOf(LocalDate.now());
        Date oneYearLater = Date.valueOf(LocalDate.now().plusYears(1));

        String weId = mk("WE-PDI-" + pdi.getPdiNo(), 64);
        if (!exists("work_efforts", "work_effort_id", weId)) {
            jdbc.update("INSERT INTO work_efforts (work_effort_id, tenant_id, work_effort_code, work_effort_type_id, current_status_id, work_effort_name, description, servicing_party_id, fixed_asset_id, facility_id, estimated_start_date, estimated_completion_date, actual_start_date, actual_completion_date, estimated_milli_seconds, actual_milli_seconds, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    weId, pdi.getTenantId(), pdi.getPdiNo(), "PDI_COMMISSIONING", "CLOSED",
                    "PDI commissioning " + pdi.getSerialNo(), "Pre-delivery inspection commissioning checklist",
                    pdi.getDealerCode(), pdi.getSerialNo(), null, today, today, today, pdi.getActivatedAt() == null ? today : Date.valueOf(pdi.getActivatedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate()),
                    18_000_000L, 18_000_000L, now);
        }
        String statusId = shortId("WES-PDI");
        jdbc.update("INSERT INTO work_effort_statuses (work_effort_status_id, tenant_id, work_effort_id, status_id, status_datetime, set_by_user_login_id, reason, created_at) VALUES (?,?,?,?,?,?,?,?)",
                statusId, pdi.getTenantId(), weId, "CLOSED", now, personaId, "PDI checklist completed; warranty clock activated", now);

        String maintId = mk("MNT-PDI-" + pdi.getPdiNo(), 64);
        if (!exists("fixed_asset_maints", "maint_id", maintId)) {
            int seq = nextSeq("fixed_asset_maints", "maint_id", "fixed_asset_id", pdi.getSerialNo());
            jdbc.update("INSERT INTO fixed_asset_maints (maint_id, tenant_id, fixed_asset_id, maint_hist_seq_id, servicing_party_id, product_maint_type_id, product_maint_seq_id, schedule_work_effort_id, status_id, interval_meter_type_id, interval_quantity, interval_uom_id, actual_meter_reading, performed_at, performed_by_party_id, recorded_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    maintId, pdi.getTenantId(), pdi.getSerialNo(), seq, pdi.getDealerCode(),
                    "PDI_INSPECTION", seq, weId, "FAM_COMPLETED", "ENGINE_HOURS", BigDecimal.ZERO, "HRS",
                    BigDecimal.ZERO, now, pdi.getDealerCode(), personaId, now);
        }

        String coverageId = mk("AWC-" + pdi.getSerialNo(), 64);
        if (!exists("asset_warranty_coverages", "coverage_id", coverageId)) {
            jdbc.update("INSERT INTO asset_warranty_coverages (coverage_id, tenant_id, fixed_asset_id, template_id, coverage_scope, effective_start_date, expires_at_date, max_engine_hours, policy_snapshot_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    coverageId, pdi.getTenantId(), pdi.getSerialNo(), "WARRANTY_TEMPLATE_STANDARD",
                    "WHOLE_UNIT", today, oneYearLater, new BigDecimal("2000.00"),
                    "{\"pdiNo\":\"" + pdi.getPdiNo() + "\",\"activated\":true}", now);
        }
    }

    public void recordSubcontractorStatus(SubcontractorAssignmentEntity sub, String personaId) {
        Timestamp now = Timestamp.from(Instant.now());
        Date today = Date.valueOf(LocalDate.now());
        Date thru = Date.valueOf(LocalDate.now().plusDays(2));
        String weId = mk("WE-" + sub.getWorkOrderNo(), 64);
        if (!exists("work_efforts", "work_effort_id", weId)) {
            jdbc.update("INSERT INTO work_efforts (work_effort_id, tenant_id, work_effort_code, work_effort_type_id, current_status_id, work_effort_name, description, servicing_party_id, fixed_asset_id, facility_id, estimated_start_date, estimated_completion_date, actual_start_date, actual_completion_date, estimated_milli_seconds, actual_milli_seconds, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    weId, sub.getTenantId(), sub.getWorkOrderNo(), "FIELD_REPAIR", sub.getStatus(),
                    "Subcontractor field repair " + sub.getSerialNo(), "Scoped single-unit subcontractor work order",
                    sub.getSubcontractorName(), sub.getSerialNo(), null, today, today, null, null, 14_400_000L, null, now);
        } else {
            jdbc.update("UPDATE work_efforts SET current_status_id = ?, servicing_party_id = ? WHERE tenant_id = ? AND work_effort_id = ?",
                    sub.getStatus(), sub.getSubcontractorName(), sub.getTenantId(), weId);
        }
        jdbc.update("INSERT INTO work_effort_statuses (work_effort_status_id, tenant_id, work_effort_id, status_id, status_datetime, set_by_user_login_id, reason, created_at) VALUES (?,?,?,?,?,?,?,?)",
                shortId("WES-SUB"), sub.getTenantId(), weId, sub.getStatus(), now, personaId,
                "Subcontractor assignment " + sub.getAssignmentId() + " -> " + sub.getStatus(), now);

        String asgnId = mk("WEPA-" + sub.getAssignmentId(), 64);
        if (!exists("work_effort_party_assignments", "work_effort_party_assignment_id", asgnId)) {
            jdbc.update("INSERT INTO work_effort_party_assignments (work_effort_party_assignment_id, tenant_id, work_effort_id, party_id, role_type_id, from_date, thru_date, assigned_by_user_login_id, status_id, status_date_time, facility_id, availability_status_id, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    asgnId, sub.getTenantId(), weId, sub.getSubcontractorName(), "SUBCONTRACTOR",
                    today, thru, personaId, sub.getStatus(), now, null, "SCOPED_SINGLE_UNIT",
                    "Least privilege 48h TTL scoped to " + sub.getSerialNo(), now);
        } else {
            jdbc.update("UPDATE work_effort_party_assignments SET status_id = ?, status_date_time = ? WHERE tenant_id = ? AND work_effort_party_assignment_id = ?",
                    sub.getStatus(), now, sub.getTenantId(), asgnId);
        }

        String pfaaId = mk("PFAA-" + sub.getAssignmentId(), 64);
        if (!exists("party_fixed_asset_assignments", "party_fixed_asset_assignment_id", pfaaId)) {
            jdbc.update("INSERT INTO party_fixed_asset_assignments (party_fixed_asset_assignment_id, tenant_id, party_id, role_type_id, fixed_asset_id, from_date, thru_date, allocated_date, status_id, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    pfaaId, sub.getTenantId(), sub.getSubcontractorName(), "SUBCONTRACTOR", sub.getSerialNo(),
                    today, thru, today, sub.getStatus(), "Custody/care scoped assignment", now);
        } else {
            jdbc.update("UPDATE party_fixed_asset_assignments SET status_id = ? WHERE tenant_id = ? AND party_fixed_asset_assignment_id = ?",
                    sub.getStatus(), sub.getTenantId(), pfaaId);
        }
    }

    public void recordRmaDock(RmaInspectionEntity rma, String personaId) {
        Timestamp now = Timestamp.from(Instant.now());
        Date today = Date.valueOf(LocalDate.now());
        String returnId = mk("RET-" + rma.getRmaNo(), 64);
        if (!exists("return_headers", "return_id", returnId)) {
            jdbc.update("INSERT INTO return_headers (return_id, tenant_id, return_number, return_header_type_id, claim_id, from_party_id, to_party_id, destination_facility_id, status_id, supplier_rma_id, tracking_no, rma_due_date, currency_uom_id, created_by_user_login_id, row_version, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    returnId, rma.getTenantId(), rma.getRmaNo(), "CUSTOMER_RETURN", rma.getClaimNo(),
                    "DLR-001", "ORG-" + rma.getTenantId().toUpperCase(), "FAC-OEM-RMA-EDM", rma.getDockStatus(),
                    "SUP-RMA-" + rma.getRmaNo(), "UPS 1Z999AA101", Date.valueOf(LocalDate.now().plusDays(30)),
                    "CAD", personaId, 1, now);
        } else {
            jdbc.update("UPDATE return_headers SET status_id = ? WHERE tenant_id = ? AND return_id = ?",
                    rma.getDockStatus(), rma.getTenantId(), returnId);
        }
        String itemId = mk("RIT-" + rma.getRmaNo(), 64);
        if (!exists("return_items", "return_item_id", itemId)) {
            jdbc.update("INSERT INTO return_items (return_item_id, tenant_id, return_id, claim_line_id, product_id, return_reason_id, return_type_id, return_quantity, received_quantity, inspection_status, inspected_by_party_id, recorded_by_user_login_id, inspected_at, notes, row_version, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    itemId, rma.getTenantId(), returnId, "LI-" + rma.getClaimNo(), "G100-T4F", "DEFECTIVE",
                    "RMA_RETURN", new BigDecimal("1.00"), new BigDecimal("1.00"), rma.getDockStatus(), personaId, personaId, now,
                    "RMA dock status " + rma.getDockStatus(), 1, now);
        } else {
            jdbc.update("UPDATE return_items SET inspection_status = ?, inspected_by_party_id = ?, inspected_at = ? WHERE tenant_id = ? AND return_item_id = ?",
                    rma.getDockStatus(), personaId, now, rma.getTenantId(), itemId);
        }
        String shipId = mk("SHP-" + rma.getRmaNo(), 64);
        if (!exists("shipments", "shipment_id", shipId)) {
            jdbc.update("INSERT INTO shipments (shipment_id, tenant_id, shipment_number, shipment_type_id, status_id, primary_return_id, origin_facility_id, destination_facility_id, from_party_id, to_party_id, estimated_ship_date, estimated_arrival_date, currency_uom_id, row_version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    shipId, rma.getTenantId(), "SHP-" + rma.getRmaNo(), "RMA_RETURN", rma.getDockStatus(), returnId,
                    "FAC-AB-REDDEER-14", "FAC-OEM-RMA-EDM", "DLR-001", "ORG-" + rma.getTenantId().toUpperCase(),
                    today, Date.valueOf(LocalDate.now().plusDays(3)), "CAD", 1, now, now);
        } else {
            jdbc.update("UPDATE shipments SET status_id = ?, updated_at = ? WHERE tenant_id = ? AND shipment_id = ?",
                    rma.getDockStatus(), now, rma.getTenantId(), shipId);
        }
        String segId = mk("SRS-" + rma.getRmaNo() + "-1", 64);
        if (!exists("shipment_route_segments", "shipment_route_segment_id", segId)) {
            jdbc.update("INSERT INTO shipment_route_segments (shipment_route_segment_id, tenant_id, shipment_id, route_segment_seq_id, origin_facility_id, dest_facility_id, carrier_party_id, shipment_method_type_id, tracking_id_number, actual_start_date, actual_arrival_date, billing_weight, actual_transport_cost, currency_uom_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    segId, rma.getTenantId(), shipId, 1, "FAC-AB-REDDEER-14", "FAC-OEM-RMA-EDM",
                    "UPS", "GROUND", "UPS 1Z999AA101", now, null, new BigDecimal("12.50"), new BigDecimal("48.00"), "CAD", now);
        }
        String receiptId = mk("SRC-" + rma.getRmaNo(), 64);
        if (!exists("shipment_receipts", "receipt_id", receiptId)) {
            jdbc.update("INSERT INTO shipment_receipts (receipt_id, tenant_id, inventory_item_id, product_id, return_id, return_item_id, shipment_id, shipment_item_id, facility_id, lot_id, location_seq_id, rejection_id, received_by_party_id, recorded_by_user_login_id, datetime_received, item_description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    receiptId, rma.getTenantId(), null, "G100-T4F", returnId, itemId, shipId, null,
                    "FAC-OEM-RMA-EDM", null, 1, null, personaId, personaId, now,
                    "RMA dock receipt " + rma.getRmaNo() + " (" + rma.getDockStatus() + ")");
        }
    }

    public void recordRmaLab(RmaInspectionEntity rma, String personaId) {
        Timestamp now = Timestamp.from(Instant.now());
        String itemId = mk("RIT-" + rma.getRmaNo(), 64);
        if (exists("return_items", "return_item_id", itemId)) {
            jdbc.update("UPDATE return_items SET inspection_status = ?, inspected_by_party_id = ?, inspected_at = ?, notes = ? WHERE tenant_id = ? AND return_item_id = ?",
                    rma.getLabVerdict(), personaId, now, "Lab verdict " + rma.getLabVerdict(), rma.getTenantId(), itemId);
        }
        String weId = mk("WE-LAB-" + rma.getRmaNo(), 64);
        if (!exists("work_efforts", "work_effort_id", weId)) {
            jdbc.update("INSERT INTO work_efforts (work_effort_id, tenant_id, work_effort_code, work_effort_type_id, current_status_id, work_effort_name, description, servicing_party_id, fixed_asset_id, facility_id, estimated_start_date, estimated_completion_date, actual_start_date, actual_completion_date, estimated_milli_seconds, actual_milli_seconds, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    weId, rma.getTenantId(), "LAB-" + rma.getRmaNo(), "RMA_LAB_INSPECTION", rma.getLabVerdict(),
                    "RMA lab inspection " + rma.getRmaNo(), "Lab verdict " + rma.getLabVerdict(),
                    "P11_LAB_EDM", rma.getSerialNo(), "FAC-OEM-RMA-EDM", null, null, Date.valueOf(LocalDate.now()), null,
                    null, 7_200_000L, now);
        }
    }

    @SuppressWarnings("unchecked")
    public void recordFieldEvent(MobileFieldEventEntity ev) {
        if (ev == null || ev.getEventType() == null) return;
        String type = ev.getEventType().toUpperCase();
        Timestamp now = ev.getCreatedAt() == null ? Timestamp.from(Instant.now()) : Timestamp.from(ev.getCreatedAt());
        Date today = Date.valueOf(now.toInstant().atZone(java.time.ZoneOffset.UTC).toLocalDate());
        Map<String, Object> payload;
        try {
            payload = ev.getPayloadJson() == null || ev.getPayloadJson().isBlank()
                    ? Map.of() : objectMapper.readValue(ev.getPayloadJson(), Map.class);
        } catch (Exception ex) {
            payload = Map.of();
        }
        String tenantId = ev.getTenantId();
        String serial = ev.getAssetSerial() == null ? "BF-G100-2024-88412" : ev.getAssetSerial();

        if (type.contains("CLOCK") || type.contains("TIME")) {
            String weId = ensureWorkEffort(tenantId, serial, "FIELD_SERVICE", "OPEN", ev.getActorRole(), now);
            BigDecimal hours = decimalOf(payload.get("hours"), new BigDecimal("1.00"));
            jdbc.update("INSERT INTO time_entries (time_entry_id, tenant_id, work_effort_id, party_id, rate_type_id, from_date, thru_date, hours, comments, client_submission_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    mk("TE-" + ev.getEventId(), 64), tenantId, weId, ev.getActorRole(), "STANDARD", now, now, hours,
                    type, ev.getEventId(), now);
        }
        if (type.contains("PM_") || type.contains("MAINT") || type.contains("PDI")) {
            String weId = ensureWorkEffort(tenantId, serial, "FIELD_SERVICE", "CLOSED", ev.getActorRole(), now);
            String maintType = type.contains("500") ? "PREVENTIVE_500H"
                    : type.contains("250") ? "PREVENTIVE_250H"
                    : type.contains("1000") ? "PREVENTIVE_1000H"
                    : type.contains("PDI") ? "PDI_INSPECTION" : "PREVENTIVE_250H";
            int seq = nextSeq("fixed_asset_maints", "maint_id", "fixed_asset_id", serial);
            BigDecimal meter = decimalOf(payload.get("meterReading"), decimalOf(payload.get("hours"), BigDecimal.ZERO));
            jdbc.update("INSERT INTO fixed_asset_maints (maint_id, tenant_id, fixed_asset_id, maint_hist_seq_id, servicing_party_id, product_maint_type_id, product_maint_seq_id, schedule_work_effort_id, status_id, interval_meter_type_id, interval_quantity, interval_uom_id, actual_meter_reading, performed_at, performed_by_party_id, recorded_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    mk("MNT-" + ev.getEventId(), 64), tenantId, serial, seq, ev.getActorRole(), maintType, seq, weId,
                    "FAM_COMPLETED", "ENGINE_HOURS", new BigDecimal("500.00"), "HRS", meter, now,
                    ev.getActorRole(), ev.getActorRole(), now);
            if (type.contains("PDI")) {
                String covId = mk("AWC-" + serial, 64);
                if (!exists("asset_warranty_coverages", "coverage_id", covId)) {
                    jdbc.update("INSERT INTO asset_warranty_coverages (coverage_id, tenant_id, fixed_asset_id, template_id, coverage_scope, effective_start_date, expires_at_date, max_engine_hours, policy_snapshot_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                            covId, tenantId, serial, "WARRANTY_TEMPLATE_STANDARD", "WHOLE_UNIT", today,
                            Date.valueOf(LocalDate.now().plusYears(1)), new BigDecimal("2000.00"),
                            "{\"source\":\"EU_PDI_SIGNOFF\"}", now);
                }
            }
        }
        if (type.contains("METER")) {
            BigDecimal meter = decimalOf(payload.get("meterValue"), decimalOf(payload.get("hours"), BigDecimal.ZERO));
            jdbc.update("INSERT INTO fixed_asset_meters (meter_reading_id, tenant_id, fixed_asset_id, product_meter_type_id, client_submission_id, meter_value, reading_source, ocr_confidence, maint_hist_seq_id, evidence_data_resource_id, recorded_by_user_login_id, reading_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    mk("MTR-" + ev.getEventId(), 64), tenantId, serial, "ENGINE_HOURS", ev.getEventId(), meter,
                    "MANUAL_OCR", new BigDecimal("0.9940"), null, null, ev.getActorRole(), now);
        }
        if (type.contains("SUBCONTRACTOR")) {
            String subStatus = String.valueOf(payload.getOrDefault("subJobStatus", "ON_SITE"));
            String weId = ensureWorkEffort(tenantId, serial, "FIELD_REPAIR", subStatus, "sub_tech_09", now);
            jdbc.update("INSERT INTO work_effort_statuses (work_effort_status_id, tenant_id, work_effort_id, status_id, status_datetime, set_by_user_login_id, reason, created_at) VALUES (?,?,?,?,?,?,?,?)",
                    shortId("WES-FIELD"), tenantId, weId, subStatus, now, "sub_tech_09", type, now);
            String asgnId = mk("WEPA-FIELD-" + serial, 64);
            if (!exists("work_effort_party_assignments", "work_effort_party_assignment_id", asgnId)) {
                jdbc.update("INSERT INTO work_effort_party_assignments (work_effort_party_assignment_id, tenant_id, work_effort_id, party_id, role_type_id, from_date, thru_date, assigned_by_user_login_id, status_id, status_date_time, facility_id, availability_status_id, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        asgnId, tenantId, weId, "sub_tech_09", "SUBCONTRACTOR", today, Date.valueOf(LocalDate.now().plusDays(2)),
                        "p5", subStatus, now, null, "SCOPED_SINGLE_UNIT", "Mobile subcontractor field event", now);
            } else {
                jdbc.update("UPDATE work_effort_party_assignments SET status_id = ?, status_date_time = ? WHERE tenant_id = ? AND work_effort_party_assignment_id = ?",
                        subStatus, now, tenantId, asgnId);
            }
        }
        if (type.contains("GEOFENCE")) {
            try {
                List<Map<String, Object>> rows = jdbc.queryForList(
                        "SELECT gps_lat, gps_lng FROM fixed_assets WHERE tenant_id = ? AND serial_no = ?", tenantId, serial);
                double lat = rows.isEmpty() ? 56.7267 : decimalOf(rows.get(0).get("gps_lat"), new BigDecimal("56.7267")).doubleValue();
                double lng = rows.isEmpty() ? -111.3790 : decimalOf(rows.get(0).get("gps_lng"), new BigDecimal("-111.3790")).doubleValue();
                String geoId = mk("GEO-" + ev.getEventId(), 64);
                if (!exists("geo_points", "geo_point_id", geoId)) {
                    jdbc.update("INSERT INTO geo_points (geo_point_id, tenant_id, geo_point_type_enum_id, description, data_source_id, latitude, longitude, elevation, elevation_uom_id, information, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                            geoId, tenantId, "FIELD_EVENT_GEOFENCE", "Mobile geofence override captured location",
                            "MOBILE_GPS", new BigDecimal(lat).setScale(6, java.math.RoundingMode.HALF_UP),
                            new BigDecimal(lng).setScale(6, java.math.RoundingMode.HALF_UP), null, "M",
                            ev.getPayloadJson(), now);
                }
                jdbc.update("INSERT INTO fixed_asset_geo_points (fixed_asset_geo_point_id, tenant_id, fixed_asset_id, geo_point_id, from_date, thru_date, recorded_by_party_id, created_at) VALUES (?,?,?,?,?,?,?,?)",
                        mk("FAGP-" + ev.getEventId(), 64), tenantId, serial, geoId, today, null, ev.getActorRole(), now);
            } catch (Exception ignored) {
            }
        }
    }

    private String ensureWorkEffort(String tenantId, String serial, String type, String status, String party, Timestamp now) {
        String weId = mk("WE-" + serial, 64);
        if (!exists("work_efforts", "work_effort_id", weId)) {
            Date today = Date.valueOf(now.toInstant().atZone(java.time.ZoneOffset.UTC).toLocalDate());
            jdbc.update("INSERT INTO work_efforts (work_effort_id, tenant_id, work_effort_code, work_effort_type_id, current_status_id, work_effort_name, description, servicing_party_id, fixed_asset_id, facility_id, estimated_start_date, estimated_completion_date, actual_start_date, actual_completion_date, estimated_milli_seconds, actual_milli_seconds, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    weId, tenantId, "WE-" + serial, type, status, "Field operation " + serial,
                    "Canonical work effort for mobile field events", party, serial, "FAC-AB-REDDEER-14",
                    today, today, today, "CLOSED".equals(status) || "FAM_COMPLETED".equals(status) ? today : null,
                    3_600_000L, null, now);
        } else {
            jdbc.update("UPDATE work_efforts SET current_status_id = ? WHERE tenant_id = ? AND work_effort_id = ?", status, tenantId, weId);
        }
        return weId;
    }

    public void recordInventoryVariance(InventoryVarianceEntity v) {
        Timestamp now = v.getCreatedAt() == null ? Timestamp.from(Instant.now()) : Timestamp.from(v.getCreatedAt());
        String iivId = mk("IIV-" + v.getVarianceId(), 64);
        if (!exists("inventory_item_variances", "inventory_item_variance_id", iivId)) {
            jdbc.update("INSERT INTO inventory_item_variances (inventory_item_variance_id, tenant_id, physical_inventory_id, inventory_item_id, variance_reason_id, available_to_promise_var, quantity_on_hand_var, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                    iivId, v.getTenantId(), v.getCountPlanNo(), v.getInvItemId(), v.getReasonCode(),
                    v.getVarianceQty(), v.getVarianceQty(), "P12 count variance posted via canonical ledger", now);
        }
        int seq = nextSeq("inventory_item_details", "inventory_item_detail_id", "inventory_item_id", v.getInvItemId());
        jdbc.update("INSERT INTO inventory_item_details (inventory_item_detail_id, tenant_id, inventory_item_id, inventory_item_detail_seq_id, effective_date, quantity_on_hand_diff, available_to_promise_diff, unit_cost, fixed_asset_id, maint_hist_seq_id, item_issuance_id, inventory_transfer_id, physical_inventory_id, receipt_id, return_id, return_item_seq_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                mk("IID-" + v.getVarianceId() + "-" + seq, 64), v.getTenantId(), v.getInvItemId(), seq, now,
                v.getVarianceQty(), v.getVarianceQty(), null, null, null, null, null, v.getCountPlanNo(), null, null, null, now);
    }

    public void recordInventoryTransfer(String tenantId, String transferId, String invItemId, String destInvItemId, BigDecimal quantity, Timestamp now) {
        Timestamp ts = now == null ? Timestamp.from(Instant.now()) : now;
        int seqOut = nextSeq("inventory_item_details", "inventory_item_detail_id", "inventory_item_id", invItemId);
        jdbc.update("INSERT INTO inventory_item_details (inventory_item_detail_id, tenant_id, inventory_item_id, inventory_item_detail_seq_id, effective_date, quantity_on_hand_diff, available_to_promise_diff, unit_cost, fixed_asset_id, maint_hist_seq_id, item_issuance_id, inventory_transfer_id, physical_inventory_id, receipt_id, return_id, return_item_seq_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                mk("IID-" + transferId + "-OUT-" + seqOut, 64), tenantId, invItemId, seqOut, ts,
                quantity.negate(), quantity.negate(), null, null, null, null, transferId, null, null, null, null, ts);
        if (destInvItemId != null) {
            int seqIn = nextSeq("inventory_item_details", "inventory_item_detail_id", "inventory_item_id", destInvItemId);
            jdbc.update("INSERT INTO inventory_item_details (inventory_item_detail_id, tenant_id, inventory_item_id, inventory_item_detail_seq_id, effective_date, quantity_on_hand_diff, available_to_promise_diff, unit_cost, fixed_asset_id, maint_hist_seq_id, item_issuance_id, inventory_transfer_id, physical_inventory_id, receipt_id, return_id, return_item_seq_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    mk("IID-" + transferId + "-IN-" + seqIn, 64), tenantId, destInvItemId, seqIn, ts,
                    quantity, quantity, null, null, null, null, transferId, null, null, null, null, ts);
        }
    }

    public void recordSettlementOutbox(SettlementDocumentEntity doc) {
        if (doc == null || doc.getDocNo() == null) return;
        String outboxId = mk("OUT-" + doc.getDocNo(), 64);
        if (exists("erp_sync_outbox", "outbox_id", outboxId)) return;
        Timestamp now = doc.getCreatedAt() == null ? Timestamp.from(Instant.now()) : Timestamp.from(doc.getCreatedAt());
        jdbc.update("INSERT INTO erp_sync_outbox (outbox_id, tenant_id, settlement_doc_id, erp_target, sync_status, attempt_count, next_retry_at, external_erp_doc_id, erp_reconciled_amount, discrepancy_amount, last_error_message, row_version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                outboxId, doc.getTenantId(), doc.getDocNo(), "NETSUITE", "PENDING", 0, null, null,
                BigDecimal.ZERO, doc.getAmountCad() == null ? BigDecimal.ZERO : doc.getAmountCad(), null, 1, now, now);
    }

    private BigDecimal decimalOf(Object raw, BigDecimal fallback) {
        if (raw == null) return fallback;
        try {
            return new BigDecimal(String.valueOf(raw));
        } catch (Exception ex) {
            return fallback;
        }
    }
}
