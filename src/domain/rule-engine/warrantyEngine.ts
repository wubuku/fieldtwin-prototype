import type {
  AgreementRuleSpec,
  AppealEligibilityEvaluation,
  AppealRequestInput,
  ApprovalTier,
  ComebackEvaluation,
  ExceptionGateCheck,
  ExceptionPolicyEvaluation,
  ExceptionRequestInput,
  PriorSamePartClaim,
  RuleTraceItem,
  WarrantyAdjudicationResult,
  WarrantyClaimInput,
  WarrantyLineAdjudication,
  WarrantyVerdict,
} from './types.ts';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function evaluateComeback(
  rule: AgreementRuleSpec,
  priorClaim: PriorSamePartClaim | null | undefined,
): ComebackEvaluation {
  const windowDays = rule.warranty_policy.exclusions.comeback_window_days ?? 60;
  const windowHours = rule.warranty_policy.exclusions.comeback_window_hours ?? 200;
  const comebackAction =
    rule.warranty_policy.exclusions.comeback_action ?? 'FLAG_FOR_HUMAN_REVIEW';

  if (!priorClaim) {
    return {
      window_days: windowDays,
      window_hours: windowHours,
      triggered: false,
      action: 'CLEAR',
      detail: `No prior claim on same asset/part within ${windowDays}d / ${windowHours}h window.`,
    };
  }

  const withinDays = priorClaim.days_since_prior_claim <= windowDays;
  const withinHours = priorClaim.hours_since_prior_claim <= windowHours;
  const triggered = withinDays || withinHours;

  return {
    window_days: windowDays,
    window_hours: windowHours,
    triggered,
    action: triggered ? comebackAction : 'CLEAR',
    detail: triggered
      ? `Prior claim ${priorClaim.claim_number} occurred ${priorClaim.days_since_prior_claim}d / ${priorClaim.hours_since_prior_claim}h ago (threshold ${windowDays}d / ${windowHours}h) → ${comebackAction}.`
      : `Prior claim ${priorClaim.claim_number} (${priorClaim.days_since_prior_claim}d / ${priorClaim.hours_since_prior_claim}h ago) outside ${windowDays}d / ${windowHours}h window.`,
  };
}

export function evaluateExceptionPolicy(
  rule: AgreementRuleSpec,
  request: ExceptionRequestInput,
  attachedEvidenceTypes: readonly string[],
): ExceptionPolicyEvaluation {
  const policy = rule.warranty_policy.exception_policies.find(
    (p) => p.reason_code === request.reason_code,
  );

  if (!policy) {
    return {
      reason_code: request.reason_code,
      declared: false,
      eligible: false,
      approval_tier: null,
      gates: [
        {
          gate_code: 'POLICY_DECLARED',
          passed: false,
          actual: request.reason_code,
          threshold: rule.warranty_policy.exception_policies
            .map((p) => p.reason_code)
            .join(', '),
        },
      ],
      missing_evidence_types: [],
      reasons: [`UNDECLARED_EXCEPTION_POLICY: ${request.reason_code} is not declared in agreement exception_policies[].`],
    };
  }

  const gates: ExceptionGateCheck[] = [];
  const reasons: string[] = [];

  if (policy.max_temp_celsius !== null && policy.max_temp_celsius !== undefined) {
    const tempPassed =
      request.ambient_temp_celsius !== undefined &&
      request.ambient_temp_celsius <= policy.max_temp_celsius;
    gates.push({
      gate_code: 'AMBIENT_TEMP',
      passed: tempPassed,
      actual:
        request.ambient_temp_celsius !== undefined
          ? `${request.ambient_temp_celsius}°C`
          : 'MISSING',
      threshold: `<= ${policy.max_temp_celsius}°C`,
    });
    if (!tempPassed) {
      reasons.push(
        `TEMP_GATE_FAILED: ambient ${request.ambient_temp_celsius ?? 'N/A'}°C exceeds max_temp_celsius ${policy.max_temp_celsius}°C.`,
      );
    }
  }

  if (policy.max_overage_hours !== null && policy.max_overage_hours !== undefined) {
    const overage = request.requested_overage_hours ?? 0;
    const overagePassed = overage <= policy.max_overage_hours;
    gates.push({
      gate_code: 'OVERAGE_HOURS',
      passed: overagePassed,
      actual: `+${overage.toFixed(2)}h`,
      threshold: `<= +${policy.max_overage_hours.toFixed(2)}h`,
    });
    if (!overagePassed) {
      reasons.push(
        `OVERAGE_CAP_EXCEEDED: requested +${overage.toFixed(2)}h exceeds max_overage_hours +${policy.max_overage_hours.toFixed(2)}h.`,
      );
    }
  }

  if (policy.max_delta_amount !== null && policy.max_delta_amount !== undefined) {
    const deltaPassed = request.requested_delta_amount <= policy.max_delta_amount;
    gates.push({
      gate_code: 'DELTA_AMOUNT',
      passed: deltaPassed,
      actual: `$${request.requested_delta_amount.toFixed(2)}`,
      threshold: `<= $${policy.max_delta_amount.toFixed(2)}`,
    });
    if (!deltaPassed) {
      reasons.push(
        `DELTA_CAP_EXCEEDED: requested $${request.requested_delta_amount.toFixed(2)} exceeds max_delta_amount $${policy.max_delta_amount.toFixed(2)}.`,
      );
    }
  }

  const evidenceSet = new Set(attachedEvidenceTypes);
  const missingEvidence = policy.required_evidence_types.filter(
    (req) => !evidenceSet.has(req),
  );
  const evidencePassed = missingEvidence.length === 0;
  gates.push({
    gate_code: 'REQUIRED_EVIDENCE',
    passed: evidencePassed,
    actual: attachedEvidenceTypes.join(', ') || 'NONE',
    threshold: policy.required_evidence_types.join(' + '),
  });
  if (!evidencePassed) {
    reasons.push(`MISSING_REQUIRED_EVIDENCE: ${missingEvidence.join(', ')}.`);
  }

  const eligible = gates.every((g) => g.passed);
  if (eligible) {
    reasons.push(
      `EXCEPTION_GATES_PASSED: ${policy.reason_code} eligible for ${policy.approval_tier} human sign-off.`,
    );
  }

  return {
    reason_code: policy.reason_code,
    declared: true,
    eligible,
    approval_tier: policy.approval_tier,
    gates,
    missing_evidence_types: missingEvidence,
    reasons,
  };
}

export function evaluateAppealEligibility(
  rule: AgreementRuleSpec,
  appeal: AppealRequestInput,
): AppealEligibilityEvaluation {
  const appealWindowDays = rule.warranty_policy.coverage_clock.appeal_window_days ?? 15;
  const maxAppealCount = rule.warranty_policy.coverage_clock.max_appeal_count ?? 1;
  const reasons: string[] = [];

  const statusAllowed =
    appeal.current_status === 'AUTO_REJECTED' || appeal.current_status === 'REJECTED';
  if (!statusAllowed) {
    reasons.push(
      `APPEAL_STATUS_INVALID: current status ${appeal.current_status} cannot enter APPEALED (requires AUTO_REJECTED or REJECTED).`,
    );
  }

  if (appeal.current_appeal_count >= maxAppealCount) {
    reasons.push(
      `MAX_APPEAL_COUNT_EXCEEDED: appeal_count ${appeal.current_appeal_count} reached max_appeal_count ${maxAppealCount}.`,
    );
  }

  if (appeal.days_since_rejection > appealWindowDays) {
    reasons.push(
      `APPEAL_WINDOW_EXPIRED: ${appeal.days_since_rejection}d exceeds appeal_window_days ${appealWindowDays}d.`,
    );
  }

  if (appeal.supplemental_evidence_types.length === 0) {
    reasons.push('APPEAL_EVIDENCE_REQUIRED: at least one supplemental evidence document is required.');
  }

  const eligible = reasons.length === 0;
  if (eligible) {
    reasons.push(
      `APPEAL_ELIGIBLE: within ${appealWindowDays}d window (${appeal.days_since_rejection}d) and appeal_count ${appeal.current_appeal_count + 1}/${maxAppealCount}.`,
    );
  }

  return {
    eligible,
    target_status: eligible ? 'APPEALED' : null,
    appeal_window_days: appealWindowDays,
    max_appeal_count: maxAppealCount,
    reasons,
  };
}

export function evaluateWarrantyAdjudication(
  rule: AgreementRuleSpec,
  input: WarrantyClaimInput,
): WarrantyAdjudicationResult {
  const trace: RuleTraceItem[] = [];
  const reasons: string[] = [];

  const clock = rule.warranty_policy.coverage_clock;
  const labor = rule.warranty_policy.labor_reimbursement;
  const travel = rule.warranty_policy.travel_reimbursement;
  const exclusions = rule.warranty_policy.exclusions;
  const thresholds = rule.warranty_policy.approval_thresholds;
  const fallback = rule.warranty_policy.fallback_policy;

  // 1. Dual-dimension warranty clock (whichever comes first, with stock_grace_limit_months penalty)
  const stockWaitMonths = Math.max(0, input.stock_wait_months ?? 0);
  const excessStockMonths = round2(
    Math.max(0, stockWaitMonths - clock.stock_grace_limit_months),
  );
  const effectiveMonthsElapsed = round2(input.months_elapsed + excessStockMonths);
  const monthsPassed = effectiveMonthsElapsed <= clock.duration_months;
  const hoursPassed = input.hours_logged <= clock.max_engine_hours;
  const stockGracePassed = excessStockMonths === 0;
  const dualClockPassed = monthsPassed && hoursPassed;

  trace.push({
    rule_id: 'WARRANTY_CALENDAR_CLOCK',
    clause_ref: 'warranty_policy.coverage_clock.duration_months',
    passed: monthsPassed,
    verdict: monthsPassed ? 'PASS' : 'EXPIRED',
    detail: `raw=${input.months_elapsed}m + excess_stock=${excessStockMonths}m (stock_wait=${stockWaitMonths}m vs grace=${clock.stock_grace_limit_months}m: ${stockGracePassed ? 'PASS' : 'PENALTY'}) => effective=${effectiveMonthsElapsed}m vs ${clock.duration_months}m limit.`,
  });
  trace.push({
    rule_id: 'WARRANTY_HOUR_CLOCK',
    clause_ref: 'warranty_policy.coverage_clock.max_engine_hours',
    passed: hoursPassed,
    verdict: hoursPassed ? 'PASS' : 'EXPIRED',
    detail: `${input.hours_logged}h vs ${clock.max_engine_hours}h limit (whichever_comes_first=true).`,
  });

  // Maintenance log check (>500h, Fail-Closed)
  const needsPmLog = input.hours_logged > exclusions.require_maintenance_log_above_hours;
  const hasMaintenanceLog =
    input.has_maintenance_log ?? input.attached_evidence_types.includes('MAINTENANCE_LOG');
  const pmLogPassed = !needsPmLog || hasMaintenanceLog;
  trace.push({
    rule_id: 'WARRANTY_PM_LOG_GATE',
    clause_ref: 'warranty_policy.exclusions.require_maintenance_log_above_hours',
    passed: pmLogPassed,
    verdict: pmLogPassed ? 'PASS' : 'MISSING_PM_LOG',
    detail: needsPmLog
      ? `Asset hours ${input.hours_logged}h > ${exclusions.require_maintenance_log_above_hours}h: maintenance log ${pmLogPassed ? 'present' : 'missing'}.`
      : `Asset hours ${input.hours_logged}h <= ${exclusions.require_maintenance_log_above_hours}h: PM log not mandatory.`,
  });

  // Claim submission window check (e.g. 30d post-repair, Fail-Closed)
  const submissionWindowDays = clock.claim_submission_window_days;
  const submissionWindowPassed =
    submissionWindowDays === undefined ||
    input.days_since_repair_completion === undefined ||
    input.days_since_repair_completion <= submissionWindowDays;
  if (submissionWindowDays !== undefined && input.days_since_repair_completion !== undefined) {
    trace.push({
      rule_id: 'WARRANTY_SUBMISSION_WINDOW',
      clause_ref: 'warranty_policy.coverage_clock.claim_submission_window_days',
      passed: submissionWindowPassed,
      verdict: submissionWindowPassed ? 'PASS' : 'LATE_SUBMISSION',
      detail: `Submitted ${input.days_since_repair_completion}d after repair completion vs ${submissionWindowDays}d window.`,
    });
  }

  // 2. Comeback repeat-failure check
  const comeback = evaluateComeback(rule, input.prior_same_part_claim);
  trace.push({
    rule_id: 'WARRANTY_COMEBACK_CHECK',
    clause_ref: 'warranty_policy.exclusions.comeback_window_days',
    passed: !comeback.triggered,
    verdict: comeback.triggered ? comeback.action : 'CLEAR',
    detail: comeback.detail,
  });

  // 3. Line-item adjudication
  const wearSet = new Set(
    exclusions.wear_and_tear_part_categories.map((c) => c.toUpperCase()),
  );
  const partsMarkupFactor = 1 + (labor.parts_markup_pct ?? 0) / 100;
  const lineResults: WarrantyLineAdjudication[] = [];
  let requiresHumanReview = false;
  let allPassThrough = input.lines.length > 0;
  let allRejected = input.lines.length > 0;

  for (const line of input.lines) {
    const claimedAmount = round2(line.claimed_qty * line.claimed_unit_rate);

    if (!dualClockPassed) {
      lineResults.push({
        line_code: line.line_code,
        line_type: line.line_type,
        status: 'REJECTED',
        claimed_amount: claimedAmount,
        approved_amount: 0,
        approved_qty: 0,
        reason_code: 'OUT_OF_WARRANTY_CLOCK',
        pass_through_oem: null,
        pass_through_routing_action: null,
        rma_required: false,
      });
      allPassThrough = false;
      continue;
    }

    if (line.line_type === 'PART') {
      const matchedPassThrough = line.component_group
        ? rule.warranty_policy.pass_through_oems.find(
            (p) =>
              p.component_group === line.component_group &&
              (!line.pass_through_oem_name ||
                p.oem_name.toLowerCase() === line.pass_through_oem_name.toLowerCase()),
          )
        : undefined;

      if (matchedPassThrough) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'PART',
          status: 'PASS_THROUGH',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: `PASS_THROUGH_${matchedPassThrough.oem_name.toUpperCase()}`,
          pass_through_oem: matchedPassThrough.oem_name,
          pass_through_routing_action: matchedPassThrough.routing_action,
          rma_required: false,
        });
        allRejected = false;
        continue;
      }

      if (line.part_category && wearSet.has(line.part_category.toUpperCase())) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'PART',
          status: 'REJECTED',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: 'WEAR_AND_TEAR_EXCLUDED',
          pass_through_oem: null,
          pass_through_routing_action: null,
          rma_required: false,
        });
        allPassThrough = false;
        continue;
      }

      if (line.catalog_match_status === 'WHOLE_UNIT' && !fallback.allow_whole_unit_claim) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'PART',
          status: 'REJECTED',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: 'WHOLE_UNIT_CLAIM_NOT_ALLOWED',
          pass_through_oem: null,
          pass_through_routing_action: null,
          rma_required: false,
        });
        allPassThrough = false;
        continue;
      }

      if (line.catalog_match_status === 'UNCATALOGED') {
        allPassThrough = false;
        if (fallback.unlisted_part_action === 'AUTO_REJECT') {
          lineResults.push({
            line_code: line.line_code,
            line_type: 'PART',
            status: 'REJECTED',
            claimed_amount: claimedAmount,
            approved_amount: 0,
            approved_qty: 0,
            reason_code: 'UNCATALOGED_AUTO_REJECT',
            pass_through_oem: null,
            pass_through_routing_action: null,
            rma_required: false,
          });
        } else {
          requiresHumanReview = true;
          allRejected = false;
          const approvedPartAmount = round2(claimedAmount * partsMarkupFactor);
          lineResults.push({
            line_code: line.line_code,
            line_type: 'PART',
            status: 'PENDING_HUMAN_REVIEW',
            claimed_amount: claimedAmount,
            approved_amount: approvedPartAmount,
            approved_qty: line.claimed_qty,
            reason_code: 'FALLBACK_UNLISTED_PART_REVIEW',
            pass_through_oem: null,
            pass_through_routing_action: null,
            rma_required: claimedAmount > thresholds.rma_required_above_part_cost,
          });
        }
        continue;
      }

      allPassThrough = false;
      allRejected = false;
      const approvedPartAmount = round2(claimedAmount * partsMarkupFactor);
      lineResults.push({
        line_code: line.line_code,
        line_type: 'PART',
        status: 'APPROVED',
        claimed_amount: claimedAmount,
        approved_amount: approvedPartAmount,
        approved_qty: line.claimed_qty,
        reason_code: 'PART_COVERED',
        pass_through_oem: null,
        pass_through_routing_action: null,
        rma_required: claimedAmount > thresholds.rma_required_above_part_cost,
      });
    } else if (line.line_type === 'LABOR') {
      const matchedPassThrough = line.component_group
        ? rule.warranty_policy.pass_through_oems.find(
            (p) =>
              p.component_group === line.component_group &&
              (!line.pass_through_oem_name ||
                p.oem_name.toLowerCase() === line.pass_through_oem_name.toLowerCase()),
          )
        : undefined;

      if (matchedPassThrough) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'LABOR',
          status: 'PASS_THROUGH',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: `PASS_THROUGH_${matchedPassThrough.oem_name.toUpperCase()}`,
          pass_through_oem: matchedPassThrough.oem_name,
          pass_through_routing_action: matchedPassThrough.routing_action,
          rma_required: false,
        });
        allRejected = false;
        continue;
      }

      allPassThrough = false;
      if (line.part_category && wearSet.has(line.part_category.toUpperCase())) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'LABOR',
          status: 'REJECTED',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: 'WEAR_AND_TEAR_EXCLUDED',
          pass_through_oem: null,
          pass_through_routing_action: null,
          rma_required: false,
        });
        continue;
      }

      if (comeback.triggered && comeback.action === 'REJECT_LABOR_ONLY') {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'LABOR',
          status: 'REJECTED',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: 'COMEBACK_LABOR_REJECTED',
          pass_through_oem: null,
          pass_through_routing_action: null,
          rma_required: false,
        });
        continue;
      }

      const effectiveRate = Math.min(line.claimed_unit_rate, labor.approved_hourly_rate);
      const hasSrt = line.srt_standard_hours !== null && line.srt_standard_hours !== undefined;
      const applyFallbackCap =
        !hasSrt && fallback.missing_srt_action === 'APPLY_DEFAULT_CAP_THEN_REVIEW';

      if (!hasSrt) {
        requiresHumanReview = true;
      }

      let approvedQty = line.claimed_qty;
      if (hasSrt && labor.enforce_srt_cap) {
        approvedQty = Math.min(line.claimed_qty, line.srt_standard_hours as number);
      } else if (applyFallbackCap) {
        approvedQty = Math.min(line.claimed_qty, fallback.default_labor_cap_hours);
      }
      const approvedAmount = round2(approvedQty * effectiveRate);
      const truncated = approvedQty < line.claimed_qty || effectiveRate < line.claimed_unit_rate;

      allRejected = false;
      lineResults.push({
        line_code: line.line_code,
        line_type: 'LABOR',
        status: !hasSrt && !applyFallbackCap ? 'PENDING_HUMAN_REVIEW' : truncated ? 'TRUNCATED' : 'APPROVED',
        claimed_amount: claimedAmount,
        approved_amount: approvedAmount,
        approved_qty: approvedQty,
        reason_code: !hasSrt
          ? applyFallbackCap
            ? 'FALLBACK_DEFAULT_LABOR_CAP'
            : 'FALLBACK_MISSING_SRT_REVIEW'
          : truncated
            ? 'SRT_LABOR_CAPPED'
            : 'SRT_LABOR_APPROVED',
        pass_through_oem: null,
        pass_through_routing_action: null,
        rma_required: false,
      });
    } else {
      // TRAVEL
      allPassThrough = false;
      if (!travel.eligible) {
        lineResults.push({
          line_code: line.line_code,
          line_type: 'TRAVEL',
          status: 'REJECTED',
          claimed_amount: claimedAmount,
          approved_amount: 0,
          approved_qty: 0,
          reason_code: 'TRAVEL_NOT_ELIGIBLE',
          pass_through_oem: null,
          pass_through_routing_action: null,
          rma_required: false,
        });
        continue;
      }

      const freeRadius = travel.retainer_free_radius_km ?? 0;
      const rtKm = line.round_trip_km ?? line.claimed_qty;
      const effectiveRtKm =
        travel.max_round_trip_km !== undefined
          ? Math.min(rtKm, travel.max_round_trip_km)
          : rtKm;
      const billableKm = Math.max(0, effectiveRtKm - freeRadius);
      const ratePerKm = travel.rate_per_km ?? line.claimed_unit_rate;
      const rawTravel = round2(billableKm * ratePerKm);
      const capAmount = travel.max_claim_cap_amount ?? rawTravel;
      const approvedAmount = round2(Math.min(rawTravel, capAmount));
      const truncated = approvedAmount < claimedAmount;

      if (approvedAmount > 0) {
        allRejected = false;
      }

      lineResults.push({
        line_code: line.line_code,
        line_type: 'TRAVEL',
        status: approvedAmount === 0 ? 'TRUNCATED' : truncated ? 'TRUNCATED' : 'APPROVED',
        claimed_amount: claimedAmount,
        approved_amount: approvedAmount,
        approved_qty: billableKm,
        reason_code:
          billableKm === 0 ? 'TRAVEL_ABSORBED_BY_RETAINER' : truncated ? 'TRAVEL_CAPPED' : 'TRAVEL_APPROVED',
        pass_through_oem: null,
        pass_through_routing_action: null,
        rma_required: false,
      });
    }
  }

  const baseApprovedAmount = round2(
    lineResults.reduce((sum, l) => sum + l.approved_amount, 0),
  );

  // 4. Exception policy evaluation
  const exceptionEvaluation = input.exception_request
    ? evaluateExceptionPolicy(rule, input.exception_request, input.attached_evidence_types)
    : null;

  let overrideDeltaAmount = 0;
  let approvalTierRequired: ApprovalTier | 'AUTO' = 'AUTO';

  if (exceptionEvaluation) {
    trace.push({
      rule_id: `EXCEPTION_POLICY_${exceptionEvaluation.reason_code}`,
      clause_ref: `warranty_policy.exception_policies[${exceptionEvaluation.reason_code}]`,
      passed: exceptionEvaluation.eligible,
      verdict: exceptionEvaluation.eligible
        ? `ELIGIBLE:${exceptionEvaluation.approval_tier}`
        : 'DENIED',
      detail: exceptionEvaluation.reasons.join(' '),
    });
    reasons.push(...exceptionEvaluation.reasons);

    if (exceptionEvaluation.eligible && input.exception_request) {
      overrideDeltaAmount = round2(input.exception_request.requested_delta_amount);
      approvalTierRequired =
        exceptionEvaluation.approval_tier === 'FOUR_EYES_P10' ||
        overrideDeltaAmount > thresholds.first_line_override_cap_amount
          ? 'FOUR_EYES_P10'
          : 'FIRST_LINE_P1';
    } else {
      // Fail-closed: denied exception requests MUST NOT fall through to AUTO_APPROVED
      overrideDeltaAmount = 0;
      requiresHumanReview = true;
      reasons.push(`EXCEPTION_DENIED_HUMAN_REVIEW_REQUIRED: ${exceptionEvaluation.reason_code}`);
    }
  }

  // 5. Appeal eligibility evaluation
  const appealEligibility = input.appeal_request
    ? evaluateAppealEligibility(rule, input.appeal_request)
    : null;

  if (appealEligibility) {
    trace.push({
      rule_id: 'WARRANTY_APPEAL_ELIGIBILITY',
      clause_ref: 'warranty_policy.coverage_clock.appeal_window_days',
      passed: appealEligibility.eligible,
      verdict: appealEligibility.eligible ? 'APPEAL_ELIGIBLE' : 'APPEAL_DENIED',
      detail: appealEligibility.reasons.join(' '),
    });
    reasons.push(...appealEligibility.reasons);
  }

  const totalApprovedAmount = round2(baseApprovedAmount + overrideDeltaAmount);

  // OCR confidence gate (bypassed when authoritative GPS_TELEMETRY hour reading is provided)
  const isGpsTelemetrySource = input.meter_source === 'GPS_TELEMETRY';
  if (isGpsTelemetrySource) {
    trace.push({
      rule_id: 'WARRANTY_GPS_TELEMETRY_HOURS',
      clause_ref: 'telematics_snapshots.engine_hours',
      passed: true,
      verdict: 'GPS_TELEMETRY_VERIFIED',
      detail: `Authoritative GPS/CAN-Bus telemetry reading (${input.hours_logged}h) used directly for warranty clock; OCR photo gate bypassed.`,
    });
  }
  const ocrLow =
    !isGpsTelemetrySource &&
    input.ocr_min_confidence !== undefined &&
    input.ocr_min_confidence < thresholds.min_ocr_confidence;
  if (ocrLow) {
    requiresHumanReview = true;
    reasons.push(
      `OCR_CONFIDENCE_BELOW_THRESHOLD: ${input.ocr_min_confidence} < ${thresholds.min_ocr_confidence}.`,
    );
  }

  if (!pmLogPassed) {
    requiresHumanReview = true;
    reasons.push('MAINTENANCE_LOG_MISSING_ABOVE_500H');
  }

  if (!submissionWindowPassed) {
    requiresHumanReview = true;
    reasons.push('SUBMISSION_WINDOW_EXCEEDED');
  }

  if (comeback.triggered) {
    requiresHumanReview = true;
    reasons.push(`COMEBACK_TRIGGERED: ${comeback.action}`);
  }

  // Final deterministic verdict
  let verdict: WarrantyVerdict;
  if (!dualClockPassed) {
    verdict = 'AUTO_REJECTED';
    reasons.push('DUAL_CLOCK_EXPIRED');
  } else if (comeback.triggered && comeback.action === 'REJECT_ALL') {
    verdict = 'AUTO_REJECTED';
  } else if (allPassThrough) {
    verdict = 'OEM_PASS_THROUGH';
    reasons.push('ALL_LINES_ROUTED_TO_COMPONENT_OEM');
  } else if (allRejected) {
    verdict = 'AUTO_REJECTED';
    reasons.push('ALL_LINES_EXCLUDED_OR_REJECTED');
  } else if (approvalTierRequired === 'FOUR_EYES_P10') {
    verdict = 'PENDING_SECOND_APPROVAL';
  } else if (
    requiresHumanReview ||
    approvalTierRequired === 'FIRST_LINE_P1' ||
    totalApprovedAmount > thresholds.auto_approve_max_amount
  ) {
    verdict = 'PENDING_HUMAN_REVIEW';
    if (approvalTierRequired === 'AUTO') {
      approvalTierRequired = 'FIRST_LINE_P1';
    }
  } else {
    verdict = 'AUTO_APPROVED';
  }

  return {
    claim_number: input.claim_number,
    agreement_code: rule.agreement_meta.agreement_code,
    verdict,
    approval_tier_required: approvalTierRequired,
    base_approved_amount: baseApprovedAmount,
    override_delta_amount: overrideDeltaAmount,
    total_approved_amount: totalApprovedAmount,
    dual_clock_passed: dualClockPassed,
    comeback,
    exception_evaluation: exceptionEvaluation,
    appeal_eligibility: appealEligibility,
    lines: lineResults,
    reasons,
    trace,
  };
}
