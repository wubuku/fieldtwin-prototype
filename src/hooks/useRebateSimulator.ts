import { useState, useMemo } from 'react';
import {
  INITIAL_LEDGER_ENTRIES,
  REBATE_TIERS,
  ANNUAL_EXCLUSIVITY_QUOTA_CAD,
  DEALER_CONTEXT,
  type LedgerEntry,
  type RebateTier,
} from '@/data/mockData';
import {
  SAMPLE_AGREEMENT_RULE,
  evaluateRebatePrograms,
  type TierCalcMethod,
} from '@/domain/rule-engine';

export type RebateCalcMode = TierCalcMethod;
export type QuotaPacingMode = 'SPRING_BREAKUP' | 'LINEAR';

export interface PartsTier {
  readonly id: string;
  readonly name: string;
  readonly nameZh: string;
  readonly minCad: number;
  readonly maxCad: number | null;
  readonly rate: number;
  readonly badge: string;
}

const PARTS_PROGRAM_SPEC = SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs.find(
  (p) => p.program_code === 'PARTS_FY26',
);

const PARTS_TIER_ZH_MAP: Record<string, string> = {
  P1_STD: '标准备件档',
  P2_STOCK: '常备库存档',
  P3_MASTER: '核心备件主档',
};

/**
 * Single Source of Truth: derived directly from 03-sample-agreement-rule.json (PARTS_FY26).
 */
export const PARTS_OFF_INVOICE_TIERS: readonly PartsTier[] = (
  PARTS_PROGRAM_SPEC?.tiers ?? []
).map((tier) => ({
  id: tier.tier_code,
  name: tier.label ?? tier.tier_code,
  nameZh: PARTS_TIER_ZH_MAP[tier.tier_code] ?? tier.label ?? tier.tier_code,
  minCad: tier.min_amount,
  maxCad: tier.max_amount ?? null,
  rate: tier.discount_rate_pct / 100,
  badge: `${tier.discount_rate_pct.toFixed(1)}%`,
}));

export const PARTS_BASE_YTD_CAD = 142_500;
export const PARTS_SIM_RESTOCK_CAD = 120_000;
export const HOUSE_ACCOUNT_SIM_AMOUNT_CAD = 400_000;

const QUOTA_SPEC = SAMPLE_AGREEMENT_RULE.exclusivity_quota;
const WHOLEGOODS_PROGRAM_SPEC = SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs.find(
  (p) => p.program_code === 'WHOLEGOODS_FY26',
);

export interface SeasonalQuarter {
  readonly quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  readonly labelEn: string;
  readonly labelZh: string;
  readonly springWeightPct: number;
  readonly linearWeightPct: number;
  readonly actualCad: number;
}

const SPRING_WEIGHTS = SAMPLE_AGREEMENT_RULE.exclusivity_quota.quarterly_weight_pct ?? [25, 15, 25, 35];

export const SEASONAL_QUARTERS: readonly SeasonalQuarter[] = [
  { quarter: 'Q1', labelEn: 'Q1 Winter Peak', labelZh: 'Q1 冬季钻采高峰', springWeightPct: SPRING_WEIGHTS[0], linearWeightPct: 25, actualCad: 460_000 },
  { quarter: 'Q2', labelEn: 'Q2 Spring Breakup', labelZh: 'Q2 春季冻融限重期', springWeightPct: SPRING_WEIGHTS[1], linearWeightPct: 25, actualCad: 265_000 },
  { quarter: 'Q3', labelEn: 'Q3 Summer Ramp', labelZh: 'Q3 夏季复工爬坡', springWeightPct: SPRING_WEIGHTS[2], linearWeightPct: 25, actualCad: 490_000 },
  { quarter: 'Q4', labelEn: 'Q4 Winterization', labelZh: 'Q4 冬季备货冲刺', springWeightPct: SPRING_WEIGHTS[3], linearWeightPct: 25, actualCad: 585_000 },
];

export interface UseRebateSimulatorResult {
  readonly calcMode: RebateCalcMode;
  readonly setCalcMode: (mode: RebateCalcMode) => void;
  readonly hasSimulatedInvoice: boolean;
  readonly toggleSimulatedInvoice: () => void;
  readonly hasSimulatedReturnClawback: boolean;
  readonly toggleSimulatedReturnClawback: () => void;
  readonly hasSimulatedPartsRestock: boolean;
  readonly toggleSimulatedPartsRestock: () => void;
  readonly hasSimulatedUnitShortfall: boolean;
  readonly toggleSimulatedUnitShortfall: () => void;
  readonly quotaPacingMode: QuotaPacingMode;
  readonly setQuotaPacingMode: (mode: QuotaPacingMode) => void;
  readonly ledgerEntries: readonly LedgerEntry[];
  readonly netYtdCad: number;
  readonly activeTier: RebateTier;
  readonly rebateEarnedCad: number;
  readonly incrementalRebateCad: number;
  readonly cliffRebateCad: number;
  readonly partsYtdCad: number;
  readonly activePartsTier: PartsTier;
  readonly partsOffInvoiceDiscountCad: number;
  readonly combinedBenefitCad: number;
  readonly quotaPct: number;
  readonly quotaRemainingCad: number;
  readonly nextTierDeltaCad: number;
  readonly nextTierUnitsDelta: number;
  readonly q2CumulativeActualCad: number;
  readonly q2ExpectedTargetCad: number;
  readonly q2PaceStatus: 'ON_TRACK' | 'WATCH' | 'AT_RISK';
  readonly hasSimulatedHouseAccount: boolean;
  readonly toggleSimulatedHouseAccount: () => void;
  readonly houseAccountAmountCad: number;
  readonly houseAccountAttainmentCreditPct: number;
  readonly houseAccountAttainmentCreditCad: number;
  readonly houseAccountCommissionPct: number;
  readonly houseAccountCommissionCad: number;
  readonly houseAccountExcludedFromRebate: boolean;
  readonly quotaPctBeforeHouseAccount: number;
}

export function useRebateSimulator(): UseRebateSimulatorResult {
  const [calcMode, setCalcMode] = useState<RebateCalcMode>('CLIFF_RETROACTIVE');
  const [hasSimulatedInvoice, setHasSimulatedInvoice] = useState<boolean>(false);
  const [hasSimulatedReturnClawback, setHasSimulatedReturnClawback] = useState<boolean>(false);
  const [hasSimulatedPartsRestock, setHasSimulatedPartsRestock] = useState<boolean>(false);
  const [hasSimulatedUnitShortfall, setHasSimulatedUnitShortfall] = useState<boolean>(false);
  const [hasSimulatedHouseAccount, setHasSimulatedHouseAccount] = useState<boolean>(false);
  const [quotaPacingMode, setQuotaPacingMode] = useState<QuotaPacingMode>('SPRING_BREAKUP');

  const ledgerEntries = useMemo<readonly LedgerEntry[]>(() => {
    const extras: LedgerEntry[] = [];
    if (hasSimulatedReturnClawback) {
      extras.push({
        id: 'cr-sim-450k',
        date: '2026-12-26',
        invoiceNo: 'CR-2026-0991 (SIM)',
        model: '7x G100-T4F Q4 Order Cancellation & Return Reversal',
        modelZh: '7 台 G100-T4F 第四季退货红字冲销（触发返利降档）',
        units: -7,
        type: 'CREDIT_RETURN',
        amountCad: -450_000,
        status: 'REVERSED',
      });
    }
    if (hasSimulatedUnitShortfall) {
      extras.push({
        id: 'inv-sim-unit-shortfall',
        date: '2026-12-27',
        invoiceNo: 'INV-2026-1599 (SIM)',
        model: 'Custom High-ASP Skid Swap (+$120K net, -5 units → 18 < 20 min_units)',
        modelZh: '高单价定制撬装换型（净额 +$120K，台数 -5 → 18 台 < 20 台门槛）',
        units: -5,
        type: 'PURCHASE',
        amountCad: 120_000,
        status: 'SIMULATED',
      });
    }
    if (hasSimulatedInvoice) {
      extras.push({
        id: 'inv-sim-400k',
        date: '2026-12-23',
        invoiceNo: 'INV-2026-1590 (SIM)',
        model: '6x G100-T4F Winter Pad Fleet Expansion',
        modelZh: '6 台 G100-T4F 第四季备货模拟单',
        units: 6,
        type: 'PURCHASE',
        amountCad: 400_000,
        status: 'SIMULATED',
      });
    }
    return [...extras, ...INITIAL_LEDGER_ENTRIES];
  }, [hasSimulatedInvoice, hasSimulatedReturnClawback, hasSimulatedUnitShortfall]);

  const netYtdCad = useMemo(
    () => ledgerEntries.reduce((sum, item) => sum + item.amountCad, 0),
    [ledgerEntries],
  );
  const netYtdUnits = useMemo(
    () => ledgerEntries.reduce((sum, item) => sum + item.units, 0),
    [ledgerEntries],
  );

  const partsYtdCad = PARTS_BASE_YTD_CAD + (hasSimulatedPartsRestock ? PARTS_SIM_RESTOCK_CAD : 0);

  const engineResult = useMemo(
    () =>
      evaluateRebatePrograms(SAMPLE_AGREEMENT_RULE, {
        programs: [
          {
            program_code: 'WHOLEGOODS_FY26',
            qualifying_amount: netYtdCad,
            qualifying_units: netYtdUnits,
            calc_method_override: calcMode,
          },
          {
            program_code: 'PARTS_FY26',
            qualifying_amount: partsYtdCad,
          },
        ],
        seasonal_quota: {
          quarterly_actuals: [
            SEASONAL_QUARTERS[0].actualCad,
            SEASONAL_QUARTERS[1].actualCad,
            SEASONAL_QUARTERS[2].actualCad,
            SEASONAL_QUARTERS[3].actualCad,
          ],
          through_quarter: 2,
          weight_override_pct:
            quotaPacingMode === 'SPRING_BREAKUP' ? SPRING_WEIGHTS : [25, 25, 25, 25],
          current_parts_stock_amount: DEALER_CONTEXT.partsStockCurrentCad,
        },
      }),
    [calcMode, netYtdCad, netYtdUnits, partsYtdCad, quotaPacingMode],
  );

  const wholegoodsEval = engineResult.programs[0];
  const partsEval = engineResult.programs[1];
  const seasonalEval = engineResult.seasonal_quota!;

  const activeTier =
    REBATE_TIERS.find((t) => t.minCad === wholegoodsEval.active_tier.min_amount) ??
    REBATE_TIERS[0];

  const activePartsTier =
    PARTS_OFF_INVOICE_TIERS.find((pt) => pt.id === partsEval.active_tier.tier_code) ??
    PARTS_OFF_INVOICE_TIERS[0];

  const houseAccountAmountCad = HOUSE_ACCOUNT_SIM_AMOUNT_CAD;
  const houseAccountAttainmentCreditPct = QUOTA_SPEC.house_account_attainment_credit_pct ?? 0;
  const houseAccountAttainmentCreditCad = Math.round(
    ((houseAccountAmountCad * houseAccountAttainmentCreditPct) / 100 + Number.EPSILON) * 100,
  ) / 100;
  const houseAccountCommissionPct = QUOTA_SPEC.house_account_commission_pct ?? 0;
  const houseAccountCommissionCad = Math.round(
    ((houseAccountAmountCad * houseAccountCommissionPct) / 100 + Number.EPSILON) * 100,
  ) / 100;
  const houseAccountExcludedFromRebate =
    WHOLEGOODS_PROGRAM_SPEC?.exclude_house_accounts_from_rebate === true;

  const quotaPctBeforeHouseAccount = Math.min(
    100,
    (netYtdCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100,
  );
  const quotaAttainmentBaseCad =
    netYtdCad + (hasSimulatedHouseAccount ? houseAccountAttainmentCreditCad : 0);
  const quotaPct = Math.min(100, (quotaAttainmentBaseCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100);
  const quotaRemainingCad = Math.max(0, ANNUAL_EXCLUSIVITY_QUOTA_CAD - quotaAttainmentBaseCad);

  return {
    calcMode,
    setCalcMode,
    hasSimulatedInvoice,
    toggleSimulatedInvoice: () => setHasSimulatedInvoice((prev) => !prev),
    hasSimulatedReturnClawback,
    toggleSimulatedReturnClawback: () => setHasSimulatedReturnClawback((prev) => !prev),
    hasSimulatedPartsRestock,
    toggleSimulatedPartsRestock: () => setHasSimulatedPartsRestock((prev) => !prev),
    hasSimulatedUnitShortfall,
    toggleSimulatedUnitShortfall: () => setHasSimulatedUnitShortfall((prev) => !prev),
    quotaPacingMode,
    setQuotaPacingMode,
    ledgerEntries,
    netYtdCad,
    activeTier,
    rebateEarnedCad: wholegoodsEval.applied_benefit,
    incrementalRebateCad: wholegoodsEval.incremental_benefit,
    cliffRebateCad: wholegoodsEval.cliff_retroactive_benefit,
    partsYtdCad,
    activePartsTier,
    partsOffInvoiceDiscountCad: partsEval.applied_benefit,
    combinedBenefitCad: engineResult.combined_benefit,
    quotaPct,
    quotaRemainingCad,
    nextTierDeltaCad: wholegoodsEval.next_tier_amount_delta,
    nextTierUnitsDelta: wholegoodsEval.next_tier_units_delta,
    q2CumulativeActualCad: seasonalEval.cumulative_actual,
    q2ExpectedTargetCad: seasonalEval.cumulative_expected_target,
    q2PaceStatus: seasonalEval.verdict,
    hasSimulatedHouseAccount,
    toggleSimulatedHouseAccount: () => setHasSimulatedHouseAccount((prev) => !prev),
    houseAccountAmountCad,
    houseAccountAttainmentCreditPct,
    houseAccountAttainmentCreditCad,
    houseAccountCommissionPct,
    houseAccountCommissionCad,
    houseAccountExcludedFromRebate,
    quotaPctBeforeHouseAccount,
  };
}
