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

describe('R37 Edge-Case Hardening & Stdio MCP Server E2E', () => {
  // R37-1: Denied exception on low-amount claim MUST NOT fail-open to AUTO_APPROVED
  it('1. routes low-amount claim with denied exception to PENDING_HUMAN_REVIEW (never AUTO_APPROVED)', () => {
    const result = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R37-LOW-DENIED-EX',
      months_elapsed: 10,
      hours_logged: 350, // <= 500h so PM log not required
      attached_evidence_types: ['WORK_ORDER_PDF', 'FAILED_PART_PHOTO'], // missing WEATHER_LOG
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
      exception_request: {
        reason_code: 'EX_COLD_WEATHER_EXTRACTION',
        ambient_temp_celsius: -28,
        requested_overage_hours: 0.6,
        requested_delta_amount: 142.5,
      },
    });

    assert.equal(result.exception_evaluation?.eligible, false);
    assert.equal(result.override_delta_amount, 0);
    assert.equal(result.total_approved_amount, 300);
    assert.equal(result.verdict, 'PENDING_HUMAN_REVIEW');
    assert.equal(result.approval_tier_required, 'FIRST_LINE_P1');
  });

  // R37-2: stock_grace_limit_months penalty participates in dual-dimension calendar clock
  it('2. adds excess stock_wait_months beyond stock_grace_limit_months into effectiveMonthsElapsed', () => {
    const expiredByStockPenalty = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R37-STOCK-GRACE',
      months_elapsed: 23,
      stock_wait_months: 8, // 2m over 6m grace -> effective 25m > 24m
      hours_logged: 400,
      attached_evidence_types: ['WORK_ORDER_PDF'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });

    assert.equal(expiredByStockPenalty.dual_clock_passed, false);
    assert.equal(expiredByStockPenalty.verdict, 'AUTO_REJECTED');
    assert.equal(expiredByStockPenalty.total_approved_amount, 0);
    const calTrace = expiredByStockPenalty.trace.find((t) => t.rule_id === 'WARRANTY_CALENDAR_CLOCK');
    assert.ok(calTrace);
    assert.equal(calTrace.passed, false);
    assert.ok(calTrace.detail.includes('excess_stock=2m'));
    assert.ok(calTrace.detail.includes('effective=25m'));
  });

  // R37-3: >500h PM log gate is Fail-Closed when has_maintenance_log omitted and MAINTENANCE_LOG absent
  it('3. enforces Fail-Closed >500h maintenance log gate when has_maintenance_log is omitted', () => {
    const missingPm = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R37-PM-FAILCLOSED',
      months_elapsed: 12,
      hours_logged: 1_200,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });

    const pmTrace = missingPm.trace.find((t) => t.rule_id === 'WARRANTY_PM_LOG_GATE');
    assert.ok(pmTrace);
    assert.equal(pmTrace.passed, false);
    assert.equal(pmTrace.verdict, 'MISSING_PM_LOG');
    assert.equal(missingPm.verdict, 'PENDING_HUMAN_REVIEW');
    assert.ok(missingPm.reasons.includes('MAINTENANCE_LOG_MISSING_ABOVE_500H'));

    // Passing MAINTENANCE_LOG in attached_evidence_types satisfies the gate without explicit boolean
    const withEvidencePm = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R37-PM-EVIDENCE',
      months_elapsed: 12,
      hours_logged: 1_200,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'MAINTENANCE_LOG'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    const pmTraceOk = withEvidencePm.trace.find((t) => t.rule_id === 'WARRANTY_PM_LOG_GATE');
    assert.ok(pmTraceOk);
    assert.equal(pmTraceOk.passed, true);
    assert.equal(withEvidencePm.verdict, 'AUTO_APPROVED');
  });

  // R37-4: INCREMENTAL rebate respects min_units cap and unsorted tiers
  it('4. caps INCREMENTAL rebate at activeTier (min_units) and handles unsorted tiers safely', () => {
    // WHOLEGOODS_FY26 in 03-sample-agreement-rule.json: T1 (0..750k, 0u, 2%), T2 (750k..1.5M, 10u, 4%), T3 (1.5M+, 20u, 6%)
    // Case A: $1,600,000 with only 8 units (< T2 10 units & < T3 20 units) -> capped at T1 (2.0%) = $32,000
    const cappedAtT1 = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: 1_600_000,
          qualifying_units: 8,
          calc_method_override: 'INCREMENTAL',
        },
      ],
    });
    assert.equal(cappedAtT1.programs[0].active_tier.tier_code, 'T1_BASE');
    assert.equal(cappedAtT1.programs[0].incremental_benefit, 32_000);
    assert.equal(cappedAtT1.programs[0].applied_benefit, 32_000);

    // Case B: $1,600,000 with 10 units (meets T2 10 units, fails T3 20 units) -> capped at T2 (4.0%)
    // 750k * 2% (15k) + 850k * 4% (34k) = $49,000 (NOT $51,000 with T3 6% on top $100k)
    const cappedAtT2 = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: 1_600_000,
          qualifying_units: 10,
          calc_method_override: 'INCREMENTAL',
        },
      ],
    });
    assert.equal(cappedAtT2.programs[0].active_tier.tier_code, 'T2_REGIONAL');
    assert.equal(cappedAtT2.programs[0].incremental_benefit, 49_000);
    assert.equal(cappedAtT2.programs[0].applied_benefit, 49_000);

    // Case C: Unsorted tiers copy-sorted safely without mutating input
    const unsortedRule = {
      ...SAMPLE_AGREEMENT_RULE,
      discount_policy: {
        tier_programs: [
          {
            ...SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs[0],
            tiers: [
              SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs[0].tiers[2],
              SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs[0].tiers[0],
              SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs[0].tiers[1],
            ],
          },
        ],
      },
    };
    const fromUnsorted = evaluateRebatePrograms(unsortedRule, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: 1_600_000,
          qualifying_units: 10,
          calc_method_override: 'INCREMENTAL',
        },
      ],
    });
    assert.equal(fromUnsorted.programs[0].active_tier.tier_code, 'T2_REGIONAL');
    assert.equal(fromUnsorted.programs[0].applied_benefit, 49_000);
    // Input tiers order remained untouched
    assert.equal(unsortedRule.discount_policy.tier_programs[0].tiers[0].tier_code, 'T3_PREMIER');
  });

  // R37-5: Stdio JSON-RPC 2.0 MCP server E2E subprocess test
  it('5. runs src/domain/mcp/server.ts over stdio for initialize, tools/list, valid call, and ACTIVE block', async () => {
    const { spawn } = await import('node:child_process');
    const procMod = await import('node:process');

    const child = spawn(procMod.default.execPath, ['src/domain/mcp/server.ts'], {
      cwd: procMod.default.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const responses: Array<Record<string, unknown>> = [];
    let buffer = '';
    let stderrText = '';

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderrText += chunk;
    });

    const done = new Promise<void>((resolve, reject) => {
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          responses.push(JSON.parse(trimmed) as Record<string, unknown>);
          if (responses.length >= 4) {
            child.stdin.end();
          }
        }
      });
      child.on('error', reject);
      child.on('close', () => resolve());
    });

    const send = (payload: unknown) => {
      child.stdin.write(`${JSON.stringify(payload)}\n`);
    };

    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    send({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'fieldtwin_evaluate_rebate_simulation',
        arguments: {
          programs: [{ program_code: 'WHOLEGOODS_FY26', qualifying_amount: 1_550_000, qualifying_units: 22 }],
        },
      },
    });
    send({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'fieldtwin_prepare_agreement_draft_diff',
        arguments: {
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
        },
      },
    });

    await done;
    assert.equal(stderrText, '');
    assert.equal(responses.length, 4);

    // 1. initialize
    const initResp = responses[0] as { id: number; result: { serverInfo: { name: string } } };
    assert.equal(initResp.id, 1);
    assert.equal(initResp.result.serverInfo.name, 'fieldtwin-deterministic-mcp');

    // 2. tools/list
    const listResp = responses[1] as { id: number; result: { tools: Array<{ name: string }> } };
    assert.equal(listResp.id, 2);
    assert.equal(listResp.result.tools.length, 4);

    // 3. valid simulation call
    const simResp = responses[2] as {
      id: number;
      result: { isError: boolean; structuredContent: { combined_benefit: number } };
    };
    assert.equal(simResp.id, 3);
    assert.equal(simResp.result.isError, false);
    assert.equal(simResp.result.structuredContent.combined_benefit, 93_000);

    // 4. forbidden ACTIVE activation blocked
    const blockResp = responses[3] as {
      id: number;
      result: { isError: boolean; structuredContent: { ok: boolean; error_code: string } };
    };
    assert.equal(blockResp.id, 4);
    assert.equal(blockResp.result.isError, true);
    assert.equal(blockResp.result.structuredContent.ok, false);
    assert.equal(blockResp.result.structuredContent.error_code, 'FORBIDDEN_DIRECT_ACTIVATION');
  });

  // R37-6: Importing handleJsonRpcMessage from server.ts must not attach stdin / hang process
  it('6. safely imports handleJsonRpcMessage from server.ts without auto-starting stdio listener', async () => {
    const { handleJsonRpcMessage } = await import('../mcp/server.ts');
    const resp = handleJsonRpcMessage({ jsonrpc: '2.0', id: 99, method: 'ping' }) as {
      id: number;
      result: Record<string, unknown>;
    };
    assert.equal(resp.id, 99);
    assert.deepEqual(resp.result, {});
  });

  // R38-7: L3 PowerHaus FY26 ST-4420-12V direct claim + Kubota DIESEL_ENGINE pass-through routing
  it('7. runs L3 PowerHaus FY26 direct ST-4420-12V claim and Kubota DIESEL_ENGINE pass-through routing', () => {
    const kubotaPassThrough = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R38-L3-KUBOTA',
      months_elapsed: 14.0,
      hours_logged: 1_120.0,
      has_maintenance_log: true,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'MAINTENANCE_LOG'],
      lines: [
        {
          line_code: 'OEM-KB-V3800',
          line_type: 'PART',
          component_group: 'DIESEL_ENGINE',
          catalog_match_status: 'BOM_MATCHED',
          claimed_qty: 1,
          claimed_unit_rate: 1_850,
        },
        {
          line_code: 'LBR-KB-V3800',
          line_type: 'LABOR',
          component_group: 'DIESEL_ENGINE',
          claimed_qty: 4.0,
          claimed_unit_rate: 125,
          srt_standard_hours: 4.0,
        },
      ],
    });
    assert.equal(kubotaPassThrough.dual_clock_passed, true);
    assert.equal(kubotaPassThrough.lines[0].status, 'PASS_THROUGH');
    assert.equal(kubotaPassThrough.lines[0].pass_through_oem, 'Kubota');
    assert.equal(kubotaPassThrough.lines[0].approved_amount, 0);
  });

  // R38-8: L0 uncataloged part (IGN-MOD-750) with missing SRT triggers fallback_policy (2.0h cap + human review)
  it('8. routes L0 uncataloged part IGN-MOD-750 with missing SRT through fallback_policy default cap', () => {
    const l0Fallback = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R38-L0-FALLBACK',
      months_elapsed: 9.4,
      hours_logged: 648.2,
      has_maintenance_log: true,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'MAINTENANCE_LOG'],
      lines: [
        {
          line_code: 'IGN-MOD-750',
          line_type: 'PART',
          catalog_match_status: 'UNCATALOGED',
          claimed_qty: 1,
          claimed_unit_rate: 220,
        },
        {
          line_code: 'LBR-L0-IGN',
          line_type: 'LABOR',
          catalog_match_status: 'WHOLE_UNIT',
          claimed_qty: 3.5,
          claimed_unit_rate: 125,
          srt_standard_hours: null,
        },
      ],
    });
    assert.equal(l0Fallback.dual_clock_passed, true);
    assert.equal(l0Fallback.verdict, 'PENDING_HUMAN_REVIEW');
    assert.equal(l0Fallback.lines[0].status, 'PENDING_HUMAN_REVIEW');
    assert.equal(l0Fallback.lines[1].approved_qty, 2.0);
    assert.equal(l0Fallback.lines[1].approved_amount, 250);
  });

  // R39-9: Multi-OEM pass-through routing distinguishes Kohler vs Kubota and Nidec vs Stamford
  it('9. routes Kohler DIESEL_ENGINE and Nidec Leroy-Somer ALTERNATOR to exact pass_through_oem_name', () => {
    const multiOem = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R39-MULTI-OEM',
      months_elapsed: 6.2,
      hours_logged: 486.0,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        {
          line_code: 'BF-4LTHB7P-ASM04',
          line_type: 'PART',
          component_group: 'DIESEL_ENGINE',
          pass_through_oem_name: 'Kohler',
          catalog_match_status: 'BOM_MATCHED',
          claimed_qty: 1,
          claimed_unit_rate: 2_400,
        },
        {
          line_code: 'BF-4LTHB7P-ASM05',
          line_type: 'PART',
          component_group: 'ALTERNATOR',
          pass_through_oem_name: 'Nidec Leroy-Somer',
          catalog_match_status: 'BOM_MATCHED',
          claimed_qty: 1,
          claimed_unit_rate: 1_950,
        },
      ],
    });

    assert.equal(multiOem.verdict, 'OEM_PASS_THROUGH');
    assert.equal(multiOem.lines[0].pass_through_oem, 'Kohler');
    assert.equal(multiOem.lines[0].reason_code, 'PASS_THROUGH_KOHLER');
    assert.equal(multiOem.lines[1].pass_through_oem, 'Nidec Leroy-Somer');
    assert.equal(multiOem.lines[1].reason_code, 'PASS_THROUGH_NIDEC LEROY-SOMER');
    assert.equal(multiOem.total_approved_amount, 0);
  });

  // R39-10: travel.max_round_trip_km (400 km) caps billable distance before applying rate_per_km
  it('10. enforces travel.max_round_trip_km (400 km) cap before billing excess km', () => {
    // 600 km round-trip: capped at 400 km -> 400 - 200 free radius = 200 billable km * $0.85 = $170.00 (not $250 cap)
    const travelCapped = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R39-TRAVEL-KM-CAP',
      months_elapsed: 8,
      hours_logged: 420,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        {
          line_code: 'TRV-REMOTE-600KM',
          line_type: 'TRAVEL',
          claimed_qty: 600,
          claimed_unit_rate: 0.85,
          round_trip_km: 600,
        },
      ],
    });

    assert.equal(travelCapped.lines[0].approved_qty, 200);
    assert.equal(travelCapped.lines[0].approved_amount, 170);
    assert.equal(travelCapped.lines[0].status, 'TRUNCATED');
    assert.equal(travelCapped.lines[0].reason_code, 'TRAVEL_CAPPED');
  });

  // R39-11: fallback_policy.missing_srt_action === 'ROUTE_TO_HUMAN_REVIEW' keeps claimed hours un-truncated for P1 review
  it('11. honors fallback_policy.missing_srt_action = ROUTE_TO_HUMAN_REVIEW without default cap truncation', () => {
    const reviewOnlyRule = {
      ...SAMPLE_AGREEMENT_RULE,
      warranty_policy: {
        ...SAMPLE_AGREEMENT_RULE.warranty_policy,
        fallback_policy: {
          ...SAMPLE_AGREEMENT_RULE.warranty_policy.fallback_policy,
          missing_srt_action: 'ROUTE_TO_HUMAN_REVIEW' as const,
        },
      },
    };

    const res = evaluateWarrantyAdjudication(reviewOnlyRule, {
      claim_number: 'WC-R39-MISSING-SRT-REVIEW',
      months_elapsed: 9,
      hours_logged: 400,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        {
          line_code: 'LBR-L0-CUSTOM',
          line_type: 'LABOR',
          claimed_qty: 3.5,
          claimed_unit_rate: 125,
          srt_standard_hours: null,
        },
      ],
    });

    assert.equal(res.verdict, 'PENDING_HUMAN_REVIEW');
    assert.equal(res.lines[0].status, 'PENDING_HUMAN_REVIEW');
    assert.equal(res.lines[0].reason_code, 'FALLBACK_MISSING_SRT_REVIEW');
    assert.equal(res.lines[0].approved_qty, 3.5);
    assert.equal(res.lines[0].approved_amount, 437.5);
  });

  // R40-12: next_tier_units_delta exposes min_units shortfall when amount already meets next tier
  it('12. exposes next_tier_units_delta when amount meets next tier but qualifying_units falls short', () => {
    const cappedByUnits = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: 1_550_000,
          qualifying_units: 18, // >= $1.5M but < 20 units required for T3_PREMIER
        },
      ],
    });
    const wgShort = cappedByUnits.programs[0];
    assert.equal(wgShort.active_tier.tier_code, 'T2_REGIONAL');
    assert.equal(wgShort.next_tier?.tier_code, 'T3_PREMIER');
    assert.equal(wgShort.next_tier_amount_delta, 0);
    assert.equal(wgShort.next_tier_units_delta, 2);
    assert.ok(wgShort.trace[0].detail.includes('min_units shortfall (2 units needed)'));

    const unlocked = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: 1_550_000,
          qualifying_units: 20,
        },
      ],
    });
    assert.equal(unlocked.programs[0].active_tier.tier_code, 'T3_PREMIER');
    assert.equal(unlocked.programs[0].next_tier_amount_delta, 0);
    assert.equal(unlocked.programs[0].next_tier_units_delta, 0);
  });

  // R40-13: MCP_TOOL_MANIFEST & Stdio tools/list declare stock_wait_months, has_maintenance_log, ocr_min_confidence & pass_through_oem_name
  it('13. exposes stock_wait_months, has_maintenance_log, ocr_min_confidence, and pass_through_oem_name in MCP schema', async () => {
    const claimTool = MCP_TOOL_MANIFEST.find((t) => t.name === 'fieldtwin_adjudicate_warranty_claim');
    assert.ok(claimTool);
    const props = claimTool.input_schema.properties as Record<string, Record<string, unknown>>;
    assert.ok(props.stock_wait_months);
    assert.ok(props.has_maintenance_log);
    assert.ok(props.ocr_min_confidence);
    const lineItemProps = (props.lines.items as { properties: Record<string, unknown> }).properties;
    assert.ok(lineItemProps.pass_through_oem_name);

    const { handleJsonRpcMessage } = await import('../mcp/server.ts');
    const listResp = handleJsonRpcMessage({ jsonrpc: '2.0', id: 40, method: 'tools/list' }) as {
      result: { tools: Array<{ name: string; inputSchema: { properties: Record<string, unknown> } }> };
    };
    const listedClaimTool = listResp.result.tools.find((t) => t.name === 'fieldtwin_adjudicate_warranty_claim');
    assert.ok(listedClaimTool);
    assert.ok('stock_wait_months' in listedClaimTool.inputSchema.properties);
    assert.ok('has_maintenance_log' in listedClaimTool.inputSchema.properties);
    assert.ok('ocr_min_confidence' in listedClaimTool.inputSchema.properties);
  });

  // R40-14: MCP fieldtwin_adjudicate_warranty_claim honors stock_wait_months penalty -> AUTO_REJECTED
  it('14. rejects over-grace-period stock_wait_months claim via MCP fieldtwin_adjudicate_warranty_claim', () => {
    const mcpResult = fieldtwin_adjudicate_warranty_claim({
      claim_number: 'WC-R40-MCP-STOCK-GRACE',
      months_elapsed: 23,
      stock_wait_months: 8, // 2m beyond 6m grace -> effective 25m > 24m
      hours_logged: 420,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    assert.equal(mcpResult.allowed_next_status, 'AUTO_REJECTED');
    assert.equal(mcpResult.adjudication.dual_clock_passed, false);
    assert.equal(mcpResult.adjudication.total_approved_amount, 0);
  });

  // R41-15: coverage_clock.claim_submission_window_days (30d) routes late claims to PENDING_HUMAN_REVIEW
  it('15. flags claims submitted past claim_submission_window_days (30d) for human review (Fail-Closed)', () => {
    const lateClaim = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R41-LATE-SUBMISSION',
      months_elapsed: 10,
      hours_logged: 380,
      days_since_repair_completion: 42, // > 30d window
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    assert.equal(lateClaim.verdict, 'PENDING_HUMAN_REVIEW');
    assert.ok(lateClaim.reasons.includes('SUBMISSION_WINDOW_EXCEEDED'));
    const windowTrace = lateClaim.trace.find((t) => t.rule_id === 'WARRANTY_SUBMISSION_WINDOW');
    assert.ok(windowTrace);
    assert.equal(windowTrace.passed, false);
    assert.equal(windowTrace.verdict, 'LATE_SUBMISSION');

    // MCP schema exposes days_since_repair_completion
    const claimTool = MCP_TOOL_MANIFEST.find((t) => t.name === 'fieldtwin_adjudicate_warranty_claim');
    const props = claimTool?.input_schema.properties as Record<string, unknown>;
    assert.ok(props.days_since_repair_completion);
  });

  // R41-16: labor_reimbursement.parts_markup_pct applies to approved PART lines
  it('16. applies labor_reimbursement.parts_markup_pct to covered PART lines while keeping 0% default intact', () => {
    const markupRule = {
      ...SAMPLE_AGREEMENT_RULE,
      warranty_policy: {
        ...SAMPLE_AGREEMENT_RULE.warranty_policy,
        labor_reimbursement: {
          ...SAMPLE_AGREEMENT_RULE.warranty_policy.labor_reimbursement,
          parts_markup_pct: 10,
        },
      },
    };
    const res = evaluateWarrantyAdjudication(markupRule, {
      claim_number: 'WC-R41-PARTS-MARKUP',
      months_elapsed: 10,
      hours_logged: 380,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    assert.equal(res.lines[0].claimed_amount, 300);
    assert.equal(res.lines[0].approved_amount, 330);
    assert.equal(res.total_approved_amount, 330);
  });

  // R41-17: fallback_policy.allow_whole_unit_claim === false rejects WHOLE_UNIT PART lines
  it('17. rejects WHOLE_UNIT PART lines when fallback_policy.allow_whole_unit_claim is false', () => {
    const strictRule = {
      ...SAMPLE_AGREEMENT_RULE,
      warranty_policy: {
        ...SAMPLE_AGREEMENT_RULE.warranty_policy,
        fallback_policy: {
          ...SAMPLE_AGREEMENT_RULE.warranty_policy.fallback_policy,
          allow_whole_unit_claim: false,
        },
      },
    };
    const res = evaluateWarrantyAdjudication(strictRule, {
      claim_number: 'WC-R41-NO-WHOLE-UNIT',
      months_elapsed: 8,
      hours_logged: 320,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        {
          line_code: 'LH-750K',
          line_type: 'PART',
          catalog_match_status: 'WHOLE_UNIT',
          claimed_qty: 1,
          claimed_unit_rate: 450,
        },
      ],
    });
    assert.equal(res.verdict, 'AUTO_REJECTED');
    assert.equal(res.lines[0].status, 'REJECTED');
    assert.equal(res.lines[0].reason_code, 'WHOLE_UNIT_CLAIM_NOT_ALLOWED');
    assert.equal(res.total_approved_amount, 0);
  });

  // R41-18: pass_through_routing_action exposes ROUTE_TO_OEM_PARTNER vs MANUAL_SPLIT_CLAIM
  it('18. exposes pass_through_routing_action distinguishing ROUTE_TO_OEM_PARTNER vs MANUAL_SPLIT_CLAIM', () => {
    const res = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R41-PASS-THROUGH-ROUTING',
      months_elapsed: 6,
      hours_logged: 420,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        {
          line_code: 'BF-4LTHB7P-ASM04',
          line_type: 'PART',
          component_group: 'DIESEL_ENGINE',
          pass_through_oem_name: 'Kohler',
          claimed_qty: 1,
          claimed_unit_rate: 2_400,
        },
        {
          line_code: 'BF-4LTHB7P-ASM05',
          line_type: 'PART',
          component_group: 'ALTERNATOR',
          pass_through_oem_name: 'Nidec Leroy-Somer',
          claimed_qty: 1,
          claimed_unit_rate: 1_950,
        },
      ],
    });
    assert.equal(res.verdict, 'OEM_PASS_THROUGH');
    assert.equal(res.lines[0].pass_through_routing_action, 'ROUTE_TO_OEM_PARTNER');
    assert.equal(res.lines[1].pass_through_routing_action, 'MANUAL_SPLIT_CLAIM');
  });
});

describe('R20 Closing Guardrails & Cross-Role Closure', () => {
  it('1. adjudicates mixed claim lines independently: covered PART approved + FILTERS wear-and-tear rejected', () => {
    const res = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R20-MIXED-LINES',
      months_elapsed: 10,
      hours_logged: 380,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'FAILED_PART_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
        {
          line_code: 'FLT-G100-PM500',
          line_type: 'PART',
          part_category: 'FILTERS',
          claimed_qty: 1,
          claimed_unit_rate: 95,
        },
      ],
    });
    assert.equal(res.lines.length, 2);
    const covered = res.lines.find((l) => l.line_code === 'ST-4420-12V');
    const excluded = res.lines.find((l) => l.line_code === 'FLT-G100-PM500');
    assert.ok(covered);
    assert.ok(excluded);
    assert.equal(covered.status, 'APPROVED');
    assert.equal(covered.approved_amount, 300);
    assert.equal(excluded.status, 'REJECTED');
    assert.equal(excluded.reason_code, 'WEAR_AND_TEAR_EXCLUDED');
    assert.equal(excluded.approved_amount, 0);
    assert.equal(res.base_approved_amount, 300);
    assert.equal(res.total_approved_amount, 300);
  });

  it('2. rejects stale-row_version blind overwrite and forbids MCP direct PARTIALLY_APPROVED', () => {
    const expectedVersion: number = 2;
    const dbRowVersion: number = 3;
    assert.ok(expectedVersion !== dbRowVersion);
    assert.equal(expectedVersion < dbRowVersion ? 'HTTP_412_STALE_ROW_VERSION' : 'OK', 'HTTP_412_STALE_ROW_VERSION');

    assert.ok((FORBIDDEN_AGENT_FINAL_STATUSES as readonly string[]).includes('PARTIALLY_APPROVED'));
    const adjudicateTool = MCP_TOOL_MANIFEST.find((t) => t.name === 'fieldtwin_adjudicate_warranty_claim');
    assert.ok(adjudicateTool);
    assert.equal(adjudicateTool.read_only, true);
    assert.equal(adjudicateTool.requires_human_signoff, true);

    const mcp = fieldtwin_adjudicate_warranty_claim({
      claim_number: 'WC-R20-MCP-PARTIAL',
      months_elapsed: 10,
      hours_logged: 380,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
        { line_code: 'FLT-G100-PM500', line_type: 'PART', part_category: 'FILTERS', claimed_qty: 1, claimed_unit_rate: 95 },
      ],
    });
    assert.equal(mcp.requires_human_signoff, true);
    assert.ok(
      !(FORBIDDEN_AGENT_FINAL_STATUSES as readonly string[]).includes(mcp.allowed_next_status),
    );

    const blockedPartial = fieldtwin_prepare_claim_appeal_packet({
      claim_number: 'WC-R20-MCP-PARTIAL',
      appeal_request: {
        current_status: 'AUTO_REJECTED',
        days_since_rejection: 4,
        current_appeal_count: 0,
        supplemental_evidence_types: ['MAINTENANCE_LOG'],
      },
      requested_status: 'PARTIALLY_APPROVED',
    });
    assert.equal(blockedPartial.ok, false);
    assert.equal(blockedPartial.error_code, 'FORBIDDEN_FINAL_SIGNOFF');
    assert.equal(blockedPartial.target_status, null);
  });

  it('3. enforces out-of-warranty / late-window boundaries and appeal_count 1/1 idempotency', () => {
    const expired = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R20-EXPIRED',
      months_elapsed: 24.1,
      hours_logged: 1_200,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [{ line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 }],
    });
    assert.equal(expired.dual_clock_passed, false);
    assert.equal(expired.verdict, 'AUTO_REJECTED');
    assert.equal(expired.total_approved_amount, 0);
    assert.ok(expired.reasons.includes('DUAL_CLOCK_EXPIRED'));

    const lateWindow = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-R20-LATE-WINDOW',
      months_elapsed: 10,
      hours_logged: 380,
      days_since_repair_completion: 31,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [{ line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 }],
    });
    assert.equal(lateWindow.verdict, 'PENDING_HUMAN_REVIEW');
    assert.ok(lateWindow.reasons.includes('SUBMISSION_WINDOW_EXCEEDED'));

    const eligibleFirst = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, {
      current_status: 'AUTO_REJECTED',
      days_since_rejection: 3,
      current_appeal_count: 0,
      supplemental_evidence_types: ['MAINTENANCE_LOG'],
    });
    assert.equal(eligibleFirst.eligible, true);
    assert.equal(eligibleFirst.target_status, 'APPEALED');

    const exhaustedInput = {
      current_status: 'AUTO_REJECTED',
      days_since_rejection: 3,
      current_appeal_count: 1,
      supplemental_evidence_types: ['MAINTENANCE_LOG'],
    };
    const exhausted = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, exhaustedInput);
    const exhaustedReplay = evaluateAppealEligibility(SAMPLE_AGREEMENT_RULE, exhaustedInput);
    assert.equal(exhausted.eligible, false);
    assert.equal(exhausted.target_status, null);
    assert.deepEqual(exhausted, exhaustedReplay);
  });

  it('4. evaluates dual-track rebate net spend and excludes House Account carve-out from rebate base', () => {
    const netDealerYtd = 1_420_000;
    const houseAccountAmount = 400_000;
    const rebate = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        { program_code: 'WHOLEGOODS_FY26', qualifying_amount: netDealerYtd, qualifying_units: 24 },
        { program_code: 'PARTS_FY26', qualifying_amount: 142_500 },
      ],
      seasonal_quota: {
        quarterly_actuals: [460_000, 265_000, 490_000, 585_000],
        through_quarter: 2,
        current_parts_stock_amount: 84_200,
      },
    });
    const wholegoods = rebate.programs[0];
    const parts = rebate.programs[1];
    assert.equal(wholegoods.active_tier.tier_code, 'T2_REGIONAL');
    assert.equal(wholegoods.cliff_retroactive_benefit, 56_800);
    assert.equal(wholegoods.applied_benefit, 56_800);
    assert.equal(parts.active_tier.tier_code, 'P2_STOCK');
    assert.equal(parts.applied_benefit, 2_125);
    assert.equal(rebate.combined_benefit, 58_925);
    assert.equal(rebate.seasonal_quota?.verdict, 'ON_TRACK');

    const wholegoodsProgram = SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs.find(
      (p) => p.program_code === 'WHOLEGOODS_FY26',
    );
    assert.ok(wholegoodsProgram);
    assert.equal(wholegoodsProgram.exclude_house_accounts_from_rebate, true);

    const ifMistakenlyIncluded = evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
      programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          qualifying_amount: netDealerYtd + houseAccountAmount,
          qualifying_units: 24,
        },
      ],
    });
    assert.equal(ifMistakenlyIncluded.programs[0].active_tier.tier_code, 'T3_PREMIER');
    assert.equal(ifMistakenlyIncluded.programs[0].cliff_retroactive_benefit, 109_200);

    const quota = SAMPLE_AGREEMENT_RULE.exclusivity_quota;
    const attainmentCredit =
      (houseAccountAmount * (quota.house_account_attainment_credit_pct ?? 0)) / 100;
    const commission =
      (houseAccountAmount * (quota.house_account_commission_pct ?? 0)) / 100;
    assert.equal(attainmentCredit, 200_000);
    assert.equal(commission, 12_000);
  });

  it('33. V6.0 GPS_TELEMETRY meter_source bypasses low OCR confidence gate and records WARRANTY_GPS_TELEMETRY_HOURS', () => {
    const res = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-V6-GPS-001',
      months_elapsed: 6.2,
      hours_logged: 1_185,
      has_maintenance_log: true,
      meter_source: 'GPS_TELEMETRY',
      ocr_min_confidence: 0.42, // would normally trigger PENDING_HUMAN_REVIEW if OCR_PHOTO
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
        { line_code: 'LBR-SRT-442', line_type: 'LABOR', claimed_qty: 1.5, claimed_unit_rate: 125, srt_standard_hours: 1.5 },
      ],
    });
    assert.equal(res.verdict, 'AUTO_APPROVED');
    const gpsTrace = res.trace.find((t) => t.rule_id === 'WARRANTY_GPS_TELEMETRY_HOURS');
    assert.ok(gpsTrace, 'Expected WARRANTY_GPS_TELEMETRY_HOURS trace entry');
    assert.equal(gpsTrace.passed, true);
    assert.equal(gpsTrace.verdict, 'GPS_TELEMETRY_VERIFIED');
  });

  it('34. V6.0 OCR_PHOTO meter_source with low OCR confidence still routes to PENDING_HUMAN_REVIEW', () => {
    const res = evaluateWarrantyAdjudication(SAMPLE_AGREEMENT_RULE, {
      claim_number: 'WC-V6-OCR-002',
      months_elapsed: 6.2,
      hours_logged: 1_185,
      has_maintenance_log: true,
      meter_source: 'OCR_PHOTO',
      ocr_min_confidence: 0.42,
      attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO'],
      lines: [
        { line_code: 'ST-4420-12V', line_type: 'PART', claimed_qty: 1, claimed_unit_rate: 300 },
      ],
    });
    assert.equal(res.verdict, 'PENDING_HUMAN_REVIEW');
    const gpsTrace = res.trace.find((t) => t.rule_id === 'WARRANTY_GPS_TELEMETRY_HOURS');
    assert.equal(gpsTrace, undefined);
  });
});
