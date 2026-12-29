import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  SAMPLE_AGREEMENT_RULE,
  evaluateAppealEligibility,
  evaluateComeback,
  evaluateExceptionPolicy,
  evaluateRebatePrograms,
  evaluateSeasonalQuota,
  evaluateWarrantyAdjudication,
} from '../rule-engine/index.ts';
import {
  FORBIDDEN_AGENT_FINAL_STATUSES,
  MCP_TOOL_MANIFEST,
  fieldtwin_adjudicate_warranty_claim,
  fieldtwin_evaluate_rebate_simulation,
  fieldtwin_prepare_agreement_draft_diff,
  fieldtwin_prepare_claim_appeal_packet,
} from '../mcp/index.ts';

describe('FieldTwin Deterministic Rule Engine (Schema v1.1.0 SSOT)', () => {
  // 1. Dual-track tier programs (WHOLEGOODS CLIFF_RETROACTIVE + PARTS OFF_INVOICE INCREMENTAL)
  it('1. evaluates dual-track tier_programs[] from 03-sample-agreement-rule.json', () => {
    const result = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        { program_code: 'WHOLEGOODS_FY26', qualifying_amount: 1_550_000, qualifying_units: 22 },
        { program_code: 'PARTS_FY26', qualifying_amount: 262_500 },
      ],
    });

    const wholegoods = result.programs[0];
    const parts = result.programs[1];

    // WHOLEGOODS_FY26: T3_PREMIER (>= $1.5M & >= 20 units) @ 6.0% CLIFF_RETROACTIVE
    assert.equal(wholegoods.active_tier.tier_code, 'T3_PREMIER');
    assert.equal(wholegoods.effective_calc_method, 'CLIFF_RETROACTIVE');
    assert.equal(wholegoods.cliff_retroactive_benefit, 93_000);
    assert.equal(wholegoods.applied_benefit, 93_000);
    // Incremental: 750k*2% (15k) + 750k*4% (30k) + 50k*6% (3k) = 48k
    assert.equal(wholegoods.incremental_benefit, 48_000);

    // PARTS_FY26: P3_MASTER (>= $250k) @ OFF_INVOICE INCREMENTAL
    // 0..100k @ 0% (0) + 100k..250k @ 5% (7,500) + 250k..262.5k @ 8% (1,000) = 8,500
    assert.equal(parts.active_tier.tier_code, 'P3_MASTER');
    assert.equal(parts.discount_mode, 'OFF_INVOICE');
    assert.equal(parts.effective_calc_method, 'INCREMENTAL');
    assert.equal(parts.applied_benefit, 8_500);

    assert.equal(result.combined_benefit, 101_500);
    assert.ok(result.trace.length >= 4);
  });

  // 2. Seasonal quarterly_weight_pct [25, 15, 25, 35] vs Linear [25, 25, 25, 25]
  it('2. evaluates Spring Breakup seasonal quota pacing vs linear at_risk_warning_ratio', () => {
    // Annual minimum = $1,800,000; Q1+Q2 actual = $700,000
    // Spring Breakup [25, 15, 25, 35]: H1 target = 40% * 1.8M = $720,000 -> ratio = 0.9722 >= 0.80 (WATCH, not AT_RISK)
    // Linear [25, 25, 25, 25]: H1 target = 50% * 1.8M = $900,000 -> ratio = 0.7778 < 0.80 (AT_RISK)
    const springEval = evaluateSeasonalQuota(SAMPLE_AGREEMENT_RULE.exclusivity_quota, {
      quarterly_actuals: [450_000, 250_000, 500_000, 600_000],
      through_quarter: 2,
      current_parts_stock_amount: 84_200,
    });
    assert.equal(springEval.cumulative_expected_target, 720_000);
    assert.equal(springEval.verdict, 'WATCH');
    assert.equal(springEval.parts_stock_met, true);

    const springOnTrack = evaluateSeasonalQuota(SAMPLE_AGREEMENT_RULE.exclusivity_quota, {
      quarterly_actuals: [460_000, 265_000, 490_000, 585_000],
      through_quarter: 2,
    });
    assert.equal(springOnTrack.cumulative_actual, 725_000);
    assert.equal(springOnTrack.verdict, 'ON_TRACK');

    const linearAtRisk = evaluateSeasonalQuota(SAMPLE_AGREEMENT_RULE.exclusivity_quota, {
      quarterly_actuals: [450_000, 250_000, 500_000, 600_000],
      through_quarter: 2,
      weight_override_pct: [25, 25, 25, 25],
    });
    assert.equal(linearAtRisk.cumulative_expected_target, 900_000);
    assert.equal(linearAtRisk.verdict, 'AT_RISK');
  });

  // 3. Dual-dimension warranty clock (24m / 2000h whichever comes first) + SRT + Travel + Pass-Through
  it('3. enforces dual-dimension warranty clock (whichever comes first) and line adjudication', () => {
    const expiredByHours = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-TEST-EXPIRED-HRS',
      months_elapsed: 10,
      hours_logged: 2_050,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    assert.equal(expiredByHours.dual_clock_passed, false);
    assert.equal(expiredByHours.verdict, 'AUTO_REJECTED');
    assert.equal(expiredByHours.total_approved_amount, 0);

    const starterClaim = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-2026-0891',
      months_elapsed: 18.3,
      hours_logged: 1_842.4,
      stock_wait_months: 3.0,
      has_maintenance_log: true,
      ocr_min_confidence: 0.994,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'WEATHER_LOG', 'FAILED_PART_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
        { line_code: 'LBR-SRT-442', line_type: 'LABOR', claimed_qty: 2.5, claimed_unit_rate: 125, srt_standard_hours: 1.5 },
        { line_code: 'TRV-RD-PAD14', line_type: 'TRAVEL', claimed_qty: 180, claimed_unit_rate: 0.85, round_trip_km: 180 },
      ],
    });
    assert.equal(starterClaim.dual_clock_passed, true);
    assert.equal(starterClaim.base_approved_amount, 487.5);
    assert.equal(starterClaim.lines[1].approved_qty, 1.5);
    assert.equal(starterClaim.lines[2].approved_amount, 0);
  });

  // 4. Comeback 60d / 200h repeat-failure detection
  it('4. flags repeat failures within 60d / 200h comeback window for human review', () => {
    const clear = evaluateComeback(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-OLD-01',
      days_since_prior_claim: 90,
      hours_since_prior_claim: 350,
    });
    assert.equal(clear.triggered, false);
    assert.equal(clear.action, 'CLEAR');

    const triggeredByDays = evaluateComeback(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-PREV-02',
      days_since_prior_claim: 45,
      hours_since_prior_claim: 260,
    });
    assert.equal(triggeredByDays.triggered, true);
    assert.equal(triggeredByDays.action, 'FLAG_FOR_HUMAN_REVIEW');

    const adjudication = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-COMEBACK-03',
      months_elapsed: 12,
      hours_logged: 400,
      attached_evidence_types: ['WORK_ORDER_PDF'],
      prior_same_part_claim: {
        claim_number: 'WC-PREV-02',
        days_since_prior_claim: 75,
        hours_since_prior_claim: 180,
      },
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 200 },
      ],
    });
    assert.equal(adjudication.comeback.triggered, true);
    assert.equal(adjudication.verdict, 'PENDING_HUMAN_REVIEW');
  });

  // 5. Exception policies deterministic boundaries (EX_COLD_WEATHER_EXTRACTION & EX_EMERGENCY_NO_PREAUTH)
  it('5. strictly enforces exception_policies[] caps, evidence types, and approval tiers', () => {
    // Valid EX_COLD_WEATHER_EXTRACTION: -28°C <= -25°C, +0.6h <= +0.8h, $142.50 <= $250, WEATHER_LOG + FAILED_PART_PHOTO
    const validCold = evaluateExceptionPolicy(
      SAMPLE_AGREEMENT_RULE,
      {
        reason_code: 'EX_COLD_WEATHER_EXTRACTION',
        ambient_temp_celsius: -28,
        requested_overage_hours: 0.6,
        requested_delta_amount: 142.5,
      },
      ['WEATHER_LOG', 'FAILED_PART_PHOTO'],
    );
    assert.equal(validCold.eligible, true);
    assert.equal(validCold.approval_tier, 'FIRST_LINE_P1');

    // Exceeds 0.8h cap (+0.9h) -> MUST fail
    const overHourCap = evaluateExceptionPolicy(
      SAMPLE_AGREEMENT_RULE,
      {
        reason_code: 'EX_COLD_WEATHER_EXTRACTION',
        ambient_temp_celsius: -28,
        requested_overage_hours: 0.9,
        requested_delta_amount: 142.5,
      },
      ['WEATHER_LOG', 'FAILED_PART_PHOTO'],
    );
    assert.equal(overHourCap.eligible, false);
    assert.ok(overHourCap.reasons.some((r) => r.includes('OVERAGE_CAP_EXCEEDED')));

    // Missing WEATHER_LOG -> MUST fail
    const missingWeatherLog = evaluateExceptionPolicy(
      SAMPLE_AGREEMENT_RULE,
      {
        reason_code: 'EX_COLD_WEATHER_EXTRACTION',
        ambient_temp_celsius: -28,
        requested_overage_hours: 0.6,
        requested_delta_amount: 142.5,
      },
      ['FAILED_PART_PHOTO'],
    );
    assert.equal(missingWeatherLog.eligible, false);
    assert.deepEqual(missingWeatherLog.missing_evidence_types, ['WEATHER_LOG']);

    // EX_EMERGENCY_NO_PREAUTH -> FOUR_EYES_P10
    const emergency = evaluateExceptionPolicy(
      SAMPLE_AGREEMENT_RULE,
      {
        reason_code: 'EX_EMERGENCY_NO_PREAUTH',
        requested_overage_hours: 3.5,
        requested_delta_amount: 1_200,
      },
      ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
    );
    assert.equal(emergency.eligible, true);
    assert.equal(emergency.approval_tier, 'FOUR_EYES_P10');

    // Undeclared / invented exception code -> MUST fail
    const invented = evaluateExceptionPolicy(
      SAMPLE_AGREEMENT_RULE,
      {
        reason_code: 'EX_AGENT_INVENTED_GOODWILL',
        requested_delta_amount: 100,
      },
      ['WORK_ORDER_PDF'],
    );
    assert.equal(invented.declared, false);
    assert.equal(invented.eligible, false);
  });

  // 6. Appeal eligibility (appeal_window_days = 15, max_appeal_count = 1)
  it('6. enforces appeal_window_days (15d) and max_appeal_count (1)', () => {
    const allowed = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
      current_status: 'AUTO_REJECTED',
      days_since_rejection: 10,
      current_appeal_count: 0,
      supplemental_evidence_types: ['MAINTENANCE_LOG'],
    });
    assert.equal(allowed.eligible, true);
    assert.equal(allowed.target_status, 'APPEALED');

    const expiredWindow = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
      current_status: 'AUTO_REJECTED',
      days_since_rejection: 16,
      current_appeal_count: 0,
      supplemental_evidence_types: ['MAINTENANCE_LOG'],
    });
    assert.equal(expiredWindow.eligible, false);
    assert.ok(expiredWindow.reasons.some((r) => r.includes('APPEAL_WINDOW_EXPIRED')));

    const secondAppealBlocked = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
      current_status: 'REJECTED',
      days_since_rejection: 5,
      current_appeal_count: 1,
      supplemental_evidence_types: ['MAINTENANCE_LOG'],
    });
    assert.equal(secondAppealBlocked.eligible, false);
    assert.ok(secondAppealBlocked.reasons.some((r) => r.includes('MAX_APPEAL_COUNT_EXCEEDED')));
  });
});

describe('External Agent MCP Facade Guardrails (FieldTwin Iron Law)', () => {
  it('exposes all 4 deterministic MCP tools in manifest', () => {
    const names = MCP_TOOL_MANIFEST.map((t) => t.name);
    assert.deepEqual(names, [
      'fieldtwin_evaluate_rebate_simulation',
      'fieldtwin_adjudicate_warranty_claim',
      'fieldtwin_prepare_agreement_draft_diff',
      'fieldtwin_prepare_claim_appeal_packet',
    ]);
  });

  it('prevents MCP claim adjudication from bypassing exception_policies[] caps or finalizing payout', () => {
    const sim = fieldtwin_evaluate_rebate_simulation({
      programs: [{ program_code: 'WHOLEGOODS_FY26', qualifying_amount: 1_420_000, qualifying_units: 23 }],
    });
    assert.equal(sim.programs[0].active_tier.tier_code, 'T2_REGIONAL');

    const blockedBypass = fieldtwin_adjudicate_warranty_claim({
      claim_number: 'WC-MCP-BYPASS',
      months_elapsed: 12,
      hours_logged: 900,
      has_maintenance_log: true,
      attached_evidence_types: ['WEATHER_LOG', 'FAILED_PART_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
      exception_request: {
        reason_code: 'EX_COLD_WEATHER_EXTRACTION',
        ambient_temp_celsius: -28,
        requested_overage_hours: 1.5, // exceeds 0.8h cap
        requested_delta_amount: 400, // exceeds $250 cap
      },
    });
    assert.equal(blockedBypass.ok, false);
    assert.equal(blockedBypass.error_code, 'EXCEPTION_POLICY_DENIED');
    assert.equal(blockedBypass.adjudication.override_delta_amount, 0);
    assert.equal(blockedBypass.requires_human_signoff, true);
    assert.ok(
      !(FORBIDDEN_AGENT_FINAL_STATUSES as readonly string[]).includes(blockedBypass.allowed_next_status),
    );
  });

  it('forbids MCP agreement draft diff from direct ACTIVE activation and requires provenance anchors', () => {
    const directActivate = fieldtwin_prepare_agreement_draft_diff({
      agreement_code: 'AGR-CA-2026-PH01',
      base_version: 2,
      requested_status: 'ACTIVE',
      proposed_changes: [
        {
          json_pointer: '/warranty_policy/labor_reimbursement/approved_hourly_rate',
          old_value: 125,
          new_value: 135,
          pdf_page: 14,
          pdf_section: 'Schedule B §2.1',
          verbatim_quote: 'Approved warranty labor rate shall be CAD $135.00/hr.',
          ocr_confidence: 0.992,
        },
      ],
    });
    assert.equal(directActivate.ok, false);
    assert.equal(directActivate.error_code, 'FORBIDDEN_DIRECT_ACTIVATION');
    assert.equal(directActivate.target_status, 'DRAFT');

    const validDraft = fieldtwin_prepare_agreement_draft_diff({
      agreement_code: 'AGR-CA-2026-PH01',
      base_version: 2,
      proposed_changes: [
        {
          json_pointer: '/warranty_policy/labor_reimbursement/approved_hourly_rate',
          old_value: 125,
          new_value: 135,
          pdf_page: 14,
          pdf_section: 'Schedule B §2.1',
          verbatim_quote: 'Approved warranty labor rate shall be CAD $135.00/hr.',
          ocr_confidence: 0.992,
        },
      ],
    });
    assert.equal(validDraft.ok, true);
    assert.equal(validDraft.target_status, 'DRAFT');
    assert.equal(validDraft.requires_human_signoff, true);
    assert.equal(
      validDraft.clause_provenance_json['/warranty_policy/labor_reimbursement/approved_hourly_rate']
        .review_status,
      'PENDING_HUMAN_SIGNOFF',
    );
  });

  it('forbids MCP appeal packet from transitioning claim to APPROVED or PAID', () => {
    for (const forbidden of ['APPROVED', 'SETTLED', 'PAID'] as const) {
      const blocked = fieldtwin_prepare_claim_appeal_packet({
        claim_number: 'WC-2026-0899',
        requested_status: forbidden,
        appeal_request: {
          current_status: 'AUTO_REJECTED',
          days_since_rejection: 4,
          current_appeal_count: 0,
          supplemental_evidence_types: ['MAINTENANCE_LOG'],
        },
      });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.error_code, 'FORBIDDEN_FINAL_SIGNOFF');
      assert.equal(blocked.target_status, null);
    }

    const validAppeal = fieldtwin_prepare_claim_appeal_packet({
      claim_number: 'WC-2026-0899',
      appeal_request: {
        current_status: 'AUTO_REJECTED',
        days_since_rejection: 4,
        current_appeal_count: 0,
        supplemental_evidence_types: ['MAINTENANCE_LOG'],
      },
    });
    assert.equal(validAppeal.ok, true);
    assert.equal(validAppeal.target_status, 'APPEALED');
    assert.equal(validAppeal.next_appeal_count, 1);
    assert.equal(validAppeal.requires_human_signoff, true);
  });
});
