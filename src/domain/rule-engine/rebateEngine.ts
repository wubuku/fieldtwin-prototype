import type {
  AgreementRuleSpec,
  DiscountTier,
  ExclusivityQuota,
  QuarterTargetBreakdown,
  RebateEvaluationResult,
  RebateProgramEvaluation,
  RebateSimulationInput,
  RuleTraceItem,
  SeasonalQuarterInput,
  SeasonalQuotaEvaluation,
  TierCalcMethod,
  TierProgram,
} from './types.ts';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function sortTiersByMinAmount(tiers: readonly DiscountTier[]): DiscountTier[] {
  return [...tiers].sort((a, b) => a.min_amount - b.min_amount);
}

function resolveActiveTier(
  tiers: readonly DiscountTier[],
  qualifyingAmount: number,
  qualifyingUnits?: number,
): DiscountTier {
  const sortedTiers = sortTiersByMinAmount(tiers);
  const safeAmount = Math.max(0, qualifyingAmount);
  let matched = sortedTiers[0];
  for (const tier of sortedTiers) {
    const meetsAmount = safeAmount >= tier.min_amount;
    const meetsUnits =
      tier.min_units == null ||
      qualifyingUnits === undefined ||
      qualifyingUnits >= tier.min_units;
    if (meetsAmount && meetsUnits) {
      matched = tier;
    }
  }
  return matched;
}

function computeIncrementalBenefit(
  tiers: readonly DiscountTier[],
  qualifyingAmount: number,
  activeTier: DiscountTier,
): number {
  const sortedTiers = sortTiersByMinAmount(tiers);
  const safeAmount = Math.max(0, qualifyingAmount);
  const activeIdx = sortedTiers.findIndex((t) => t.tier_code === activeTier.tier_code);
  const capIdx = activeIdx >= 0 ? activeIdx : 0;

  let total = 0;
  for (let i = 0; i <= capIdx; i += 1) {
    const tier = sortedTiers[i];
    if (safeAmount <= tier.min_amount) continue;
    // Tiers above activeTier are never eligible; any volume beyond activeTier.max_amount
    // remains priced at activeTier.discount_rate_pct (capped by min_units eligibility).
    const upper =
      i === capIdx
        ? safeAmount
        : tier.max_amount == null
          ? Math.min(safeAmount, sortedTiers[i + 1].min_amount)
          : Math.min(safeAmount, tier.max_amount);
    const slice = Math.max(0, upper - tier.min_amount);
    total += slice * (tier.discount_rate_pct / 100);
  }
  return round2(total);
}

export function evaluateTierProgram(
  program: TierProgram,
  qualifyingAmount: number,
  qualifyingUnits?: number,
  calcMethodOverride?: TierCalcMethod,
): RebateProgramEvaluation {
  const safeAmount = Math.max(0, qualifyingAmount);
  const effectiveMethod: TierCalcMethod = calcMethodOverride ?? program.tier_calc_method;
  const sortedTiers = sortTiersByMinAmount(program.tiers);
  const activeTier = resolveActiveTier(sortedTiers, safeAmount, qualifyingUnits);
  const activeIndex = sortedTiers.findIndex((t) => t.tier_code === activeTier.tier_code);
  const nextTier =
    activeIndex >= 0 && activeIndex + 1 < sortedTiers.length
      ? sortedTiers[activeIndex + 1]
      : null;

  const incrementalBenefit = computeIncrementalBenefit(sortedTiers, safeAmount, activeTier);
  const cliffRetroactiveBenefit = round2(safeAmount * (activeTier.discount_rate_pct / 100));
  const appliedBenefit =
    effectiveMethod === 'CLIFF_RETROACTIVE'
      ? cliffRetroactiveBenefit
      : incrementalBenefit;
  const nextTierAmountDelta = nextTier
    ? round2(Math.max(0, nextTier.min_amount - safeAmount))
    : 0;
  const nextTierUnitsDelta =
    nextTier?.min_units != null && qualifyingUnits !== undefined
      ? Math.max(0, nextTier.min_units - qualifyingUnits)
      : 0;

  const trace: RuleTraceItem[] = [
    {
      rule_id: `TIER_RESOLUTION_${program.program_code}`,
      clause_ref: `discount_policy.tier_programs[${program.program_code}].tiers`,
      passed: true,
      verdict: activeTier.tier_code,
      detail: `Volume ${safeAmount.toFixed(2)}${qualifyingUnits !== undefined ? ` (${qualifyingUnits} units)` : ''} resolved to ${activeTier.tier_code} (${activeTier.discount_rate_pct.toFixed(1)}%)${nextTier && nextTierAmountDelta === 0 && nextTierUnitsDelta > 0 ? ` — capped below ${nextTier.tier_code} by min_units shortfall (${nextTierUnitsDelta} units needed)` : ''}.`,
    },
    {
      rule_id: `CALC_METHOD_${program.program_code}`,
      clause_ref: `discount_policy.tier_programs[${program.program_code}].tier_calc_method`,
      passed: true,
      verdict: `${program.discount_mode}:${effectiveMethod}`,
      detail: `Applied ${effectiveMethod} under ${program.discount_mode}: benefit = ${appliedBenefit.toFixed(2)} (incremental=${incrementalBenefit.toFixed(2)}, cliff=${cliffRetroactiveBenefit.toFixed(2)}).`,
    },
  ];

  return {
    program_code: program.program_code,
    discount_mode: program.discount_mode,
    effective_calc_method: effectiveMethod,
    qualifying_amount: round2(safeAmount),
    qualifying_units: qualifyingUnits ?? null,
    active_tier: activeTier,
    next_tier: nextTier,
    next_tier_amount_delta: nextTierAmountDelta,
    next_tier_units_delta: nextTierUnitsDelta,
    incremental_benefit: incrementalBenefit,
    cliff_retroactive_benefit: cliffRetroactiveBenefit,
    applied_benefit: appliedBenefit,
    trace,
  };
}

export function evaluateSeasonalQuota(
  quota: ExclusivityQuota,
  input: SeasonalQuarterInput,
): SeasonalQuotaEvaluation {
  const weights: readonly [number, number, number, number] =
    input.weight_override_pct ?? quota.quarterly_weight_pct ?? [25, 25, 25, 25];

  const weightSum = weights[0] + weights[1] + weights[2] + weights[3];
  if (Math.abs(weightSum - 100) > 0.01) {
    throw new Error(`quarterly_weight_pct must sum to 100 (got ${weightSum})`);
  }

  const quarters: QuarterTargetBreakdown[] = ([1, 2, 3, 4] as const).map((q, idx) => {
    const weightPct = weights[idx];
    const targetAmount = round2((quota.annual_minimum_amount * weightPct) / 100);
    const actualAmount = round2(Math.max(0, input.quarterly_actuals[idx]));
    return {
      quarter: q,
      weight_pct: weightPct,
      target_amount: targetAmount,
      actual_amount: actualAmount,
      met: actualAmount >= targetAmount,
    };
  });

  const cumulativeActual = round2(
    quarters
      .slice(0, input.through_quarter)
      .reduce((sum, q) => sum + q.actual_amount, 0),
  );
  const cumulativeExpectedTarget = round2(
    quarters
      .slice(0, input.through_quarter)
      .reduce((sum, q) => sum + q.target_amount, 0),
  );

  const attainmentRatio =
    cumulativeExpectedTarget > 0
      ? Math.round((cumulativeActual / cumulativeExpectedTarget) * 10000) / 10000
      : 1;

  const verdict: 'ON_TRACK' | 'WATCH' | 'AT_RISK' =
    cumulativeActual >= cumulativeExpectedTarget
      ? 'ON_TRACK'
      : attainmentRatio < quota.at_risk_warning_ratio
        ? 'AT_RISK'
        : 'WATCH';

  const partsStockRequired = quota.minimum_parts_stock_amount ?? 0;
  const partsStockMet =
    input.current_parts_stock_amount === undefined
      ? null
      : input.current_parts_stock_amount >= partsStockRequired;

  const trace: RuleTraceItem[] = [
    {
      rule_id: 'QUOTA_SEASONAL_PACING',
      clause_ref: 'exclusivity_quota.quarterly_weight_pct',
      passed: verdict === 'ON_TRACK',
      verdict,
      detail: `Q1..Q${input.through_quarter} cumulative actual ${cumulativeActual.toFixed(2)} vs seasonal weighted target ${cumulativeExpectedTarget.toFixed(2)} (weights [${weights.join(', ')}], ratio ${(attainmentRatio * 100).toFixed(1)}%, warning ratio ${(quota.at_risk_warning_ratio * 100).toFixed(0)}%).`,
    },
  ];

  if (partsStockMet !== null) {
    trace.push({
      rule_id: 'QUOTA_MIN_PARTS_STOCK',
      clause_ref: 'exclusivity_quota.minimum_parts_stock_amount',
      passed: partsStockMet,
      verdict: partsStockMet ? 'MET' : 'SHORTFALL',
      detail: `Current parts stock ${(input.current_parts_stock_amount ?? 0).toFixed(2)} vs minimum ${partsStockRequired.toFixed(2)}.`,
    });
  }

  return {
    annual_minimum_amount: quota.annual_minimum_amount,
    through_quarter: input.through_quarter,
    weights_pct: weights,
    cumulative_actual: cumulativeActual,
    cumulative_expected_target: cumulativeExpectedTarget,
    attainment_ratio: attainmentRatio,
    at_risk_warning_ratio: quota.at_risk_warning_ratio,
    verdict,
    quarters,
    parts_stock_met: partsStockMet,
    trace,
  };
}

export function evaluateRebatePrograms(
  rule: AgreementRuleSpec,
  input: RebateSimulationInput,
): RebateEvaluationResult {
  const programEvaluations: RebateProgramEvaluation[] = [];
  const allTrace: RuleTraceItem[] = [];
  const reasons: string[] = [];

  for (const item of input.programs) {
    const program = rule.discount_policy.tier_programs.find(
      (p) => p.program_code === item.program_code,
    );
    if (!program) {
      throw new Error(`Unknown tier program_code: ${item.program_code}`);
    }
    const evaluated = evaluateTierProgram(
      program,
      item.qualifying_amount,
      item.qualifying_units,
      item.calc_method_override,
    );
    programEvaluations.push(evaluated);
    allTrace.push(...evaluated.trace);
    reasons.push(
      `${evaluated.program_code}: ${evaluated.active_tier.tier_code} (${evaluated.active_tier.discount_rate_pct}%) → ${evaluated.applied_benefit.toFixed(2)} ${rule.agreement_meta.currency}`,
    );
  }

  const combinedBenefit = round2(
    programEvaluations.reduce((sum, p) => sum + p.applied_benefit, 0),
  );

  const seasonalQuota = input.seasonal_quota
    ? evaluateSeasonalQuota(rule.exclusivity_quota, input.seasonal_quota)
    : null;

  if (seasonalQuota) {
    allTrace.push(...seasonalQuota.trace);
    reasons.push(
      `SEASONAL_QUOTA(Q1..Q${seasonalQuota.through_quarter}): ${seasonalQuota.verdict} (${seasonalQuota.cumulative_actual.toFixed(2)} / ${seasonalQuota.cumulative_expected_target.toFixed(2)})`,
    );
  }

  return {
    agreement_code: rule.agreement_meta.agreement_code,
    schema_version: rule.schema_version,
    currency: rule.agreement_meta.currency,
    programs: programEvaluations,
    combined_benefit: combinedBenefit,
    seasonal_quota: seasonalQuota,
    verdict: 'EVALUATED',
    reasons,
    trace: allTrace,
  };
}
