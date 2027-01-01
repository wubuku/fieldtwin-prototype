-- ============================================================================
-- FieldTwin Flyway V10 (Wave 10): Canonical V6 Asset / Agreement / Claim /
-- WorkEffort / Return / Shipment / Inventory (36 canonical tables)
-- H2/PG16 compatible; all tables carry tenant_id for RLS isolation.
-- ============================================================================

CREATE TABLE fixed_asset_geo_points (
    fixed_asset_geo_point_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    geo_point_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    recorded_by_party_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE fixed_asset_idents (
    ident_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    fixed_asset_ident_type_id VARCHAR(32) NOT NULL,
    id_value VARCHAR(128) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE fixed_asset_maints (
    maint_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    maint_hist_seq_id INTEGER NOT NULL,
    servicing_party_id VARCHAR(64),
    product_maint_type_id VARCHAR(32),
    product_maint_seq_id INTEGER,
    schedule_work_effort_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    interval_meter_type_id VARCHAR(32),
    interval_quantity NUMERIC(12, 2),
    interval_uom_id VARCHAR(32),
    actual_meter_reading NUMERIC(12, 2),
    performed_at TIMESTAMP WITH TIME ZONE,
    performed_by_party_id VARCHAR(64),
    recorded_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE fixed_asset_meters (
    meter_reading_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    product_meter_type_id VARCHAR(32) NOT NULL,
    client_submission_id VARCHAR(128),
    meter_value NUMERIC(12, 2) NOT NULL,
    reading_source VARCHAR(32) NOT NULL,
    ocr_confidence NUMERIC(5, 4),
    maint_hist_seq_id INTEGER,
    evidence_data_resource_id VARCHAR(64),
    recorded_by_user_login_id VARCHAR(64),
    reading_date TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE fixed_asset_registrations (
    fixed_asset_registration_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    registration_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    registration_date DATE NOT NULL,
    gov_agency_party_id VARCHAR(64),
    registration_number VARCHAR(64),
    license_number VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE party_fixed_asset_assignments (
    party_fixed_asset_assignment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    role_type_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    allocated_date DATE,
    status_id VARCHAR(32) NOT NULL,
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE asset_warranty_coverages (
    coverage_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    template_id VARCHAR(64),
    coverage_scope VARCHAR(64) NOT NULL,
    effective_start_date DATE NOT NULL,
    expires_at_date DATE,
    max_engine_hours NUMERIC(12, 2),
    policy_snapshot_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE agreements (
    agreement_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    agreement_code VARCHAR(64) NOT NULL,
    agreement_type_id VARCHAR(32) NOT NULL,
    party_id_from VARCHAR(64) NOT NULL,
    party_id_to VARCHAR(64) NOT NULL,
    role_type_id_from VARCHAR(64),
    role_type_id_to VARCHAR(64),
    exclusivity_type VARCHAR(32),
    currency_uom_id VARCHAR(8) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    row_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE agreement_terms (
    agreement_term_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    version_id VARCHAR(64) NOT NULL,
    term_type_id VARCHAR(32) NOT NULL,
    term_code VARCHAR(64) NOT NULL,
    description VARCHAR(255),
    min_value NUMERIC(14, 2),
    max_value NUMERIC(14, 2),
    min_quantity INTEGER,
    term_value NUMERIC(14, 2),
    term_days INTEGER,
    text_value VARCHAR(255),
    term_payload_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE agreement_geographical_appls (
    appl_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    version_id VARCHAR(64) NOT NULL,
    geo_id VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE agreement_product_appls (
    agreement_product_appl_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    version_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    price NUMERIC(14, 2),
    currency_uom_id VARCHAR(8),
    qualifies_for_rebate BOOLEAN NOT NULL,
    comments VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE annual_quotas (
    quota_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    agreement_id VARCHAR(64) NOT NULL,
    channel_party_id VARCHAR(64) NOT NULL,
    period_label VARCHAR(32) NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    minimum_target_amount NUMERIC(14, 2) NOT NULL,
    minimum_target_units INTEGER NOT NULL,
    minimum_parts_stock_amount NUMERIC(14, 2) NOT NULL,
    current_parts_stock_amount NUMERIC(14, 2) NOT NULL,
    ytd_qualifying_amount NUMERIC(14, 2) NOT NULL,
    ytd_qualifying_units INTEGER NOT NULL,
    current_tier_term_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    cure_deadline DATE
);

CREATE TABLE warranty_policy_templates (
    template_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    policy_code VARCHAR(64) NOT NULL,
    duration_months INTEGER NOT NULL,
    max_engine_hours INTEGER NOT NULL,
    stock_grace_months INTEGER NOT NULL,
    wear_exclusion_json TEXT,
    pass_through_oems_json TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE claim_adjudication_overrides (
    override_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_id VARCHAR(64) NOT NULL,
    base_amount NUMERIC(14, 2) NOT NULL,
    override_delta NUMERIC(14, 2) NOT NULL,
    reason_code VARCHAR(64) NOT NULL,
    policy_ref VARCHAR(64),
    justification_note VARCHAR(300),
    requires_second_signoff BOOLEAN NOT NULL,
    approved_by_user_login_id VARCHAR(64),
    second_approved_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE claim_assocs (
    claim_assoc_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_id_from VARCHAR(64) NOT NULL,
    claim_id_to VARCHAR(64) NOT NULL,
    claim_assoc_type_id VARCHAR(64) NOT NULL,
    notes VARCHAR(300),
    created_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE claim_contents (
    claim_content_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_id VARCHAR(64) NOT NULL,
    data_resource_id VARCHAR(64) NOT NULL,
    client_submission_id VARCHAR(128),
    evidence_type VARCHAR(64),
    ocr_extracted_json TEXT,
    ocr_confidence NUMERIC(5, 4),
    uploaded_by_user_login_id VARCHAR(64),
    uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE work_efforts (
    work_effort_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_effort_code VARCHAR(64) NOT NULL,
    work_effort_type_id VARCHAR(32) NOT NULL,
    current_status_id VARCHAR(32) NOT NULL,
    work_effort_name VARCHAR(255) NOT NULL,
    description VARCHAR(300),
    servicing_party_id VARCHAR(64),
    fixed_asset_id VARCHAR(64),
    facility_id VARCHAR(64),
    estimated_start_date DATE,
    estimated_completion_date DATE,
    actual_start_date DATE,
    actual_completion_date DATE,
    estimated_milli_seconds BIGINT,
    actual_milli_seconds BIGINT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE work_effort_good_standards (
    work_effort_good_standard_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_effort_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64),
    work_effort_good_std_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    status_id VARCHAR(32) NOT NULL,
    estimated_quantity NUMERIC(12, 2),
    estimated_cost NUMERIC(14, 2),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE work_effort_party_assignments (
    work_effort_party_assignment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_effort_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    role_type_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    assigned_by_user_login_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    status_date_time TIMESTAMP WITH TIME ZONE,
    facility_id VARCHAR(64),
    availability_status_id VARCHAR(32),
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE work_effort_statuses (
    work_effort_status_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_effort_id VARCHAR(64) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    status_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    set_by_user_login_id VARCHAR(64),
    reason VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE time_entries (
    time_entry_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_effort_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64),
    rate_type_id VARCHAR(32),
    from_date TIMESTAMP WITH TIME ZONE,
    thru_date TIMESTAMP WITH TIME ZONE,
    hours NUMERIC(8, 2) NOT NULL,
    comments VARCHAR(300),
    client_submission_id VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE cust_request_parties (
    cust_request_party_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    role_type_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE cust_request_statuses (
    cust_request_status_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_id VARCHAR(64) NOT NULL,
    claim_line_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    status_date TIMESTAMP WITH TIME ZONE NOT NULL,
    change_by_user_login_id VARCHAR(64),
    reason_code VARCHAR(64),
    notes VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE return_headers (
    return_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    return_number VARCHAR(64) NOT NULL,
    return_header_type_id VARCHAR(32) NOT NULL,
    claim_id VARCHAR(64),
    from_party_id VARCHAR(64),
    to_party_id VARCHAR(64),
    destination_facility_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    supplier_rma_id VARCHAR(64),
    tracking_no VARCHAR(64),
    rma_due_date DATE,
    currency_uom_id VARCHAR(8),
    created_by_user_login_id VARCHAR(64),
    row_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE return_items (
    return_item_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    return_id VARCHAR(64) NOT NULL,
    claim_line_id VARCHAR(64),
    product_id VARCHAR(64),
    return_reason_id VARCHAR(32),
    return_type_id VARCHAR(32),
    return_quantity NUMERIC(12, 2) NOT NULL,
    received_quantity NUMERIC(12, 2),
    inspection_status VARCHAR(32) NOT NULL,
    inspected_by_party_id VARCHAR(64),
    recorded_by_user_login_id VARCHAR(64),
    inspected_at TIMESTAMP WITH TIME ZONE,
    notes VARCHAR(300),
    row_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE return_statuses (
    return_status_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    return_id VARCHAR(64) NOT NULL,
    return_item_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    change_by_user_login_id VARCHAR(64),
    status_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
    notes VARCHAR(300)
);

CREATE TABLE shipments (
    shipment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    shipment_number VARCHAR(64) NOT NULL,
    shipment_type_id VARCHAR(32) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    primary_return_id VARCHAR(64),
    origin_facility_id VARCHAR(64),
    destination_facility_id VARCHAR(64),
    from_party_id VARCHAR(64),
    to_party_id VARCHAR(64),
    estimated_ship_date DATE,
    estimated_arrival_date DATE,
    currency_uom_id VARCHAR(8),
    row_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE shipment_items (
    shipment_item_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    shipment_id VARCHAR(64) NOT NULL,
    shipment_item_seq_id INTEGER NOT NULL,
    product_id VARCHAR(64),
    quantity NUMERIC(12, 2) NOT NULL,
    fixed_asset_id VARCHAR(64),
    lot_id VARCHAR(64),
    shipment_content_description VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE shipment_receipts (
    receipt_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    inventory_item_id VARCHAR(64),
    product_id VARCHAR(64),
    return_id VARCHAR(64),
    return_item_id VARCHAR(64),
    shipment_id VARCHAR(64),
    shipment_item_id VARCHAR(64),
    facility_id VARCHAR(64),
    lot_id VARCHAR(64),
    location_seq_id INTEGER,
    rejection_id VARCHAR(64),
    received_by_party_id VARCHAR(64),
    recorded_by_user_login_id VARCHAR(64),
    datetime_received TIMESTAMP WITH TIME ZONE NOT NULL,
    item_description VARCHAR(255)
);

CREATE TABLE shipment_route_segments (
    shipment_route_segment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    shipment_id VARCHAR(64) NOT NULL,
    route_segment_seq_id INTEGER NOT NULL,
    origin_facility_id VARCHAR(64),
    dest_facility_id VARCHAR(64),
    carrier_party_id VARCHAR(64),
    shipment_method_type_id VARCHAR(32),
    tracking_id_number VARCHAR(64),
    actual_start_date TIMESTAMP WITH TIME ZONE,
    actual_arrival_date TIMESTAMP WITH TIME ZONE,
    billing_weight NUMERIC(12, 2),
    actual_transport_cost NUMERIC(14, 2),
    currency_uom_id VARCHAR(8),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE shipment_statuses (
    shipment_status_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    shipment_id VARCHAR(64) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    status_date TIMESTAMP WITH TIME ZONE NOT NULL,
    change_by_user_login_id VARCHAR(64),
    notes VARCHAR(300)
);

CREATE TABLE inventory_item_details (
    inventory_item_detail_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    inventory_item_id VARCHAR(64) NOT NULL,
    inventory_item_detail_seq_id INTEGER NOT NULL,
    effective_date TIMESTAMP WITH TIME ZONE NOT NULL,
    quantity_on_hand_diff NUMERIC(12, 2) NOT NULL,
    available_to_promise_diff NUMERIC(12, 2) NOT NULL,
    unit_cost NUMERIC(14, 2),
    fixed_asset_id VARCHAR(64),
    maint_hist_seq_id INTEGER,
    item_issuance_id VARCHAR(64),
    inventory_transfer_id VARCHAR(64),
    physical_inventory_id VARCHAR(64),
    receipt_id VARCHAR(64),
    return_id VARCHAR(64),
    return_item_seq_id INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE inventory_item_variances (
    inventory_item_variance_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    physical_inventory_id VARCHAR(64) NOT NULL,
    inventory_item_id VARCHAR(64) NOT NULL,
    variance_reason_id VARCHAR(32) NOT NULL,
    available_to_promise_var NUMERIC(12, 2) NOT NULL,
    quantity_on_hand_var NUMERIC(12, 2) NOT NULL,
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE item_issuances (
    item_issuance_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    inventory_item_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64),
    maint_hist_seq_id INTEGER,
    work_effort_id VARCHAR(64),
    issued_date_time TIMESTAMP WITH TIME ZONE NOT NULL,
    issued_by_user_login_id VARCHAR(64),
    quantity NUMERIC(12, 2) NOT NULL,
    cancel_quantity NUMERIC(12, 2),
    notes VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE physical_inventories (
    physical_inventory_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    physical_inventory_code VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    physical_inventory_date DATE NOT NULL,
    party_id VARCHAR(64),
    general_comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE erp_sync_outbox (
    outbox_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    settlement_doc_id VARCHAR(64) NOT NULL,
    erp_target VARCHAR(64) NOT NULL,
    sync_status VARCHAR(32) NOT NULL,
    attempt_count INTEGER NOT NULL,
    next_retry_at TIMESTAMP WITH TIME ZONE,
    external_erp_doc_id VARCHAR(128),
    erp_reconciled_amount NUMERIC(14, 2),
    discrepancy_amount NUMERIC(14, 2),
    last_error_message VARCHAR(300),
    row_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
