/**
 * FieldTwin Deterministic Rule Engine Types (Schema v1.1.0)
 * Pure TypeScript contract aligned 1:1 with docs/architecture/03-rule-engine-agreement-schema.json.
 * Zero LLM, zero randomness — every adjudication produces structured rule_id / clause_ref / verdict / reasons / trace.
 */

export type CurrencyCode = 'USD' | 'CAD';
export type DiscountMode = 'OFF_INVOICE' | 'RETROACTIVE_REBATE' | 'HYBRID';
export type TierCalcMethod = 'INCREMENTAL' | 'CLIFF_RETROACTIVE';
export type PeriodType = 'CALENDAR_YEAR' | 'CONTRACT_YEAR' | 'QUARTERLY';
export type AttainmentBasis = 'PO_DATE' | 'SHIP_DATE' | 'INVOICE_DATE' | 'PAID_DATE';
export type EligibleCategory = 'WHOLEGOODS' | 'PARTS' | 'ACCESSORIES' | 'DEMO_UNIT' | 'CLEARANCE';
export type ApprovalTier = 'FIRST_LINE_P1' | 'FOUR_EYES_P10';
export type ComebackAction = 'FLAG_FOR_HUMAN_REVIEW' | 'REJECT_LABOR_ONLY' | 'REJECT_ALL';
export type EvidenceType =
  | 'WORK_ORDER_PDF'
  | 'HOUR_METER_PHOTO'
  | 'NAMEPLATE_PHOTO'
  | 'FAILED_PART_PHOTO'
  | 'MAINTENANCE_LOG'
  | 'VOICE_MEMO'
  | 'WEATHER_LOG'
  | 'EMERGENCY_LOG'
  | 'PREAUTH_WAIVER';

export interface AgreementMeta {
  readonly agreement_code: string;
  readonly version: number;
  readonly dealer_code: string;
  readonly currency: CurrencyCode;
  readonly effective_from: string;
  readonly effective_to: string;
  readonly territories: readonly string[];
  readonly exclusivity_type: 'EXCLUSIVE' | 'NON_EXCLUSIVE' | 'SEMI_EXCLUSIVE';
  readonly source_document_sha256?: string;
}

export interface DiscountTier {
  readonly tier_code: string;
  readonly label?: string;
  readonly min_amount: number;
  readonly max_amount?: number | null;
  readonly min_units?: number | null;
  readonly discount_rate_pct: number;
}

export interface TierProgram {
  readonly program_code: string;
  readonly eligible_categories: readonly EligibleCategory[];
  readonly discount_mode: DiscountMode;
  readonly tier_calc_method: TierCalcMethod;
  readonly period_type: PeriodType;
  readonly attainment_basis: AttainmentBasis;
  readonly exclude_house_accounts_from_rebate?: boolean;
  readonly rebate_settlement_cadence?: 'QUARTERLY' | 'SEMI_ANNUAL' | 'ANNUAL';
  readonly tiers: readonly DiscountTier[];
}

export interface ExclusivityQuota {
  readonly annual_minimum_amount: number;
  readonly annual_minimum_units?: number | null;
  readonly minimum_parts_stock_amount?: number;
  readonly house_account_attainment_credit_pct?: number;
  readonly house_account_commission_pct?: number;
  readonly at_risk_warning_ratio: number;
  readonly cure_period_days: number;
  readonly allow_buy_up?: boolean;
  readonly buy_up_penalty_pct?: number;
  readonly non_compliance_actions: readonly string[];
  readonly quarterly_weight_pct?: readonly [number, number, number, number];
}

export interface CoverageClock {
  readonly start_date_basis: 'IN_SERVICE_DATE' | 'SHIP_DATE' | 'INVOICE_DATE';
  readonly duration_months: number;
  readonly max_engine_hours: number;
  readonly whichever_comes_first: true;
  readonly stock_grace_limit_months: number;
  readonly rental_fleet_auto_start?: boolean;
  readonly claim_submission_window_days?: number;
  readonly appeal_window_days?: number;
  readonly max_appeal_count?: number;
}

export interface LaborReimbursement {
  readonly approved_hourly_rate: number;
  readonly enforce_srt_cap: boolean;
  readonly max_overage_tolerance_pct: number;
  readonly parts_markup_pct?: number;
}

export interface TravelReimbursement {
  readonly eligible: boolean;
  readonly rate_per_km?: number;
  readonly travel_hourly_rate?: number;
  readonly retainer_free_radius_km?: number;
  readonly max_claim_cap_amount?: number;
  readonly max_round_trip_km?: number;
}

export interface WarrantyExclusions {
  readonly wear_and_tear_part_categories: readonly string[];
  readonly require_maintenance_log_above_hours: number;
  readonly comeback_window_days?: number;
  readonly comeback_window_hours?: number;
  readonly comeback_action?: ComebackAction;
}

export interface PassThroughOem {
  readonly component_group: string;
  readonly oem_name: string;
  readonly routing_action: 'ROUTE_TO_OEM_PARTNER' | 'MANUAL_SPLIT_CLAIM';
  readonly coverage_duration_months?: number;
  readonly coverage_max_hours?: number;
}

export interface ApprovalThresholds {
  readonly auto_approve_max_amount: number;
  readonly first_line_override_cap_amount: number;
  readonly min_ocr_confidence: number;
  readonly rma_required_above_part_cost: number;
}

export interface FallbackPolicy {
  readonly allow_whole_unit_claim: boolean;
  readonly unlisted_part_action: 'ROUTE_TO_HUMAN_REVIEW' | 'AUTO_REJECT';
  readonly missing_srt_action: 'ROUTE_TO_HUMAN_REVIEW' | 'APPLY_DEFAULT_CAP_THEN_REVIEW';
  readonly default_labor_cap_hours: number;
  readonly ai_advisory_wear_check?: boolean;
}

export interface ExceptionPolicy {
  readonly reason_code: string;
  readonly condition_expression_desc: string;
  readonly max_temp_celsius?: number | null;
  readonly max_overage_hours?: number | null;
  readonly max_delta_amount?: number | null;
  readonly required_evidence_types: readonly string[];
  readonly approval_tier: ApprovalTier;
}

export interface WarrantyPolicy {
  readonly coverage_clock: CoverageClock;
  readonly labor_reimbursement: LaborReimbursement;
  readonly travel_reimbursement: TravelReimbursement;
  readonly exclusions: WarrantyExclusions;
  readonly pass_through_oems: readonly PassThroughOem[];
  readonly approval_thresholds: ApprovalThresholds;
  readonly fallback_policy: FallbackPolicy;
  readonly exception_policies: readonly ExceptionPolicy[];
}

export interface SettlementPolicy {
  readonly default_method: 'CREDIT_MEMO' | 'WIRE_TRANSFER';
  readonly erp_target: 'NETSUITE' | 'QUICKBOOKS_ONLINE' | 'MANUAL_CSV';
  readonly auto_sync_to_erp?: boolean;
}

export interface AgreementRuleSpec {
  readonly schema_version: '1.1.0';
  readonly agreement_meta: AgreementMeta;
  readonly discount_policy: {
    readonly tier_programs: readonly TierProgram[];
  };
  readonly exclusivity_quota: ExclusivityQuota;
  readonly warranty_policy: WarrantyPolicy;
  readonly settlement_policy: SettlementPolicy;
}

// ============================================================================
// Structured Evaluation Trace & Outputs
// ============================================================================

export interface RuleTraceItem {
  readonly rule_id: string;
  readonly clause_ref: string;
  readonly passed: boolean;
  readonly verdict: string;
  readonly detail: string;
}

export interface ProgramInput {
  readonly program_code: string;
  readonly qualifying_amount: number;
  readonly qualifying_units?: number;
  readonly calc_method_override?: TierCalcMethod;
}

export interface SeasonalQuarterInput {
  readonly quarterly_actuals: readonly [number, number, number, number];
  readonly through_quarter: 1 | 2 | 3 | 4;
  readonly weight_override_pct?: readonly [number, number, number, number];
  readonly current_parts_stock_amount?: number;
}

export interface RebateSimulationInput {
  readonly programs: readonly ProgramInput[];
  readonly seasonal_quota?: SeasonalQuarterInput;
}

export interface RebateProgramEvaluation {
  readonly program_code: string;
  readonly discount_mode: DiscountMode;
  readonly effective_calc_method: TierCalcMethod;
  readonly qualifying_amount: number;
  readonly qualifying_units: number | null;
  readonly active_tier: DiscountTier;
  readonly next_tier: DiscountTier | null;
  readonly next_tier_amount_delta: number;
  readonly next_tier_units_delta: number;
  readonly incremental_benefit: number;
  readonly cliff_retroactive_benefit: number;
  readonly applied_benefit: number;
  readonly trace: readonly RuleTraceItem[];
}

export interface QuarterTargetBreakdown {
  readonly quarter: 1 | 2 | 3 | 4;
  readonly weight_pct: number;
  readonly target_amount: number;
  readonly actual_amount: number;
  readonly met: boolean;
}

export interface SeasonalQuotaEvaluation {
  readonly annual_minimum_amount: number;
  readonly through_quarter: 1 | 2 | 3 | 4;
  readonly weights_pct: readonly [number, number, number, number];
  readonly cumulative_actual: number;
  readonly cumulative_expected_target: number;
  readonly attainment_ratio: number;
  readonly at_risk_warning_ratio: number;
  readonly verdict: 'ON_TRACK' | 'WATCH' | 'AT_RISK';
  readonly quarters: readonly QuarterTargetBreakdown[];
  readonly parts_stock_met: boolean | null;
  readonly trace: readonly RuleTraceItem[];
}

export interface RebateEvaluationResult {
  readonly agreement_code: string;
  readonly schema_version: string;
  readonly currency: CurrencyCode;
  readonly programs: readonly RebateProgramEvaluation[];
  readonly combined_benefit: number;
  readonly seasonal_quota: SeasonalQuotaEvaluation | null;
  readonly verdict: 'EVALUATED';
  readonly reasons: readonly string[];
  readonly trace: readonly RuleTraceItem[];
}

// ============================================================================
// Warranty Adjudication Inputs & Outputs
// ============================================================================

export interface WarrantyLineInput {
  readonly line_code: string;
  readonly line_type: 'PART' | 'LABOR' | 'TRAVEL';
  readonly part_category?: string;
  readonly component_group?: string;
  readonly pass_through_oem_name?: string;
  readonly catalog_match_status?: 'BOM_MATCHED' | 'CATALOG_MATCHED' | 'WHOLE_UNIT' | 'UNCATALOGED';
  readonly claimed_qty: number;
  readonly claimed_unit_rate: number;
  readonly srt_standard_hours?: number | null;
  readonly round_trip_km?: number;
}

export interface PriorSamePartClaim {
  readonly claim_number: string;
  readonly days_since_prior_claim: number;
  readonly hours_since_prior_claim: number;
}

export interface ExceptionRequestInput {
  readonly reason_code: string;
  readonly ambient_temp_celsius?: number;
  readonly requested_overage_hours?: number;
  readonly requested_delta_amount: number;
}

export interface AppealRequestInput {
  readonly current_status: string;
  readonly days_since_rejection: number;
  readonly current_appeal_count: number;
  readonly supplemental_evidence_types: readonly string[];
}

export interface WarrantyClaimInput {
  readonly claim_number: string;
  readonly months_elapsed: number;
  readonly hours_logged: number;
  readonly meter_source?: 'GPS_TELEMETRY' | 'OCR_PHOTO' | 'MANUAL_ENTRY';
  readonly stock_wait_months?: number;
  readonly days_since_repair_completion?: number;
  readonly has_maintenance_log?: boolean;
  readonly ocr_min_confidence?: number;
  readonly attached_evidence_types: readonly string[];
  readonly lines: readonly WarrantyLineInput[];
  readonly prior_same_part_claim?: PriorSamePartClaim | null;
  readonly exception_request?: ExceptionRequestInput | null;
  readonly appeal_request?: AppealRequestInput | null;
}

export interface WarrantyLineAdjudication {
  readonly line_code: string;
  readonly line_type: 'PART' | 'LABOR' | 'TRAVEL';
  readonly status: 'APPROVED' | 'TRUNCATED' | 'REJECTED' | 'PASS_THROUGH' | 'PENDING_HUMAN_REVIEW';
  readonly claimed_amount: number;
  readonly approved_amount: number;
  readonly approved_qty: number;
  readonly reason_code: string;
  readonly pass_through_oem: string | null;
  readonly pass_through_routing_action: 'ROUTE_TO_OEM_PARTNER' | 'MANUAL_SPLIT_CLAIM' | null;
  readonly rma_required: boolean;
}

export interface ExceptionGateCheck {
  readonly gate_code: 'POLICY_DECLARED' | 'AMBIENT_TEMP' | 'OVERAGE_HOURS' | 'DELTA_AMOUNT' | 'REQUIRED_EVIDENCE';
  readonly passed: boolean;
  readonly actual: string;
  readonly threshold: string;
}

export interface ExceptionPolicyEvaluation {
  readonly reason_code: string;
  readonly declared: boolean;
  readonly eligible: boolean;
  readonly approval_tier: ApprovalTier | null;
  readonly gates: readonly ExceptionGateCheck[];
  readonly missing_evidence_types: readonly string[];
  readonly reasons: readonly string[];
}

export interface ComebackEvaluation {
  readonly window_days: number;
  readonly window_hours: number;
  readonly triggered: boolean;
  readonly action: ComebackAction | 'CLEAR';
  readonly detail: string;
}

export interface AppealEligibilityEvaluation {
  readonly eligible: boolean;
  readonly target_status: 'APPEALED' | null;
  readonly appeal_window_days: number;
  readonly max_appeal_count: number;
  readonly reasons: readonly string[];
}

export type WarrantyVerdict =
  | 'AUTO_APPROVED'
  | 'PENDING_HUMAN_REVIEW'
  | 'PENDING_SECOND_APPROVAL'
  | 'AUTO_REJECTED'
  | 'OEM_PASS_THROUGH';

export interface WarrantyAdjudicationResult {
  readonly claim_number: string;
  readonly agreement_code: string;
  readonly verdict: WarrantyVerdict;
  readonly approval_tier_required: ApprovalTier | 'AUTO';
  readonly base_approved_amount: number;
  readonly override_delta_amount: number;
  readonly total_approved_amount: number;
  readonly dual_clock_passed: boolean;
  readonly comeback: ComebackEvaluation;
  readonly exception_evaluation: ExceptionPolicyEvaluation | null;
  readonly appeal_eligibility: AppealEligibilityEvaluation | null;
  readonly lines: readonly WarrantyLineAdjudication[];
  readonly reasons: readonly string[];
  readonly trace: readonly RuleTraceItem[];
}
