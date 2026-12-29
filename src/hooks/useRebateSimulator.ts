import { useState, useMemo } from 'react';
import {
  INITIAL_LEDGER_ENTRIES,
  REBATE_TIERS,
  ANNUAL_EXCLUSIVITY_QUOTA_CAD,
  type LedgerEntry,
  type RebateTier,
} from '@/data/mockData';

export type RebateCalcMode = 'INCREMENTAL' | 'CLIFF_RETROACTIVE';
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

export const PARTS_OFF_INVOICE_TIERS: readonly PartsTier[] = [
  { id: 'pt1', name: 'Base Parts', nameZh: '基础备件档', minCad: 0, maxCad: 100_000, rate: 0.04, badge: '4.0%' },
  { id: 'pt2', name: 'Preferred Parts', nameZh: '优选备件档', minCad: 100_000, maxCad: 150_000, rate: 0.06, badge: '6.0%' },
  { id: 'pt3', name: 'Stocking Partner', nameZh: '核心常备档', minCad: 150_000, maxCad: null, rate: 0.08, badge: '8.0%' },
];

export const PARTS_BASE_YTD_CAD = 142_500;
export const PARTS_SIM_RESTOCK_CAD = 25_000;

export interface SeasonalQuarter {
  readonly quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  readonly labelEn: string;
  readonly labelZh: string;
  readonly springWeightPct: number;
  readonly linearWeightPct: number;
  readonly actualCad: number;
}

export const SEASONAL_QUARTERS: readonly SeasonalQuarter[] = [
  { quarter: 'Q1', labelEn: 'Q1 Winter Peak', labelZh: 'Q1 冬季钻采高峰', springWeightPct: 25, linearWeightPct: 25, actualCad: 520_000 },
  { quarter: 'Q2', labelEn: 'Q2 Spring Breakup', labelZh: 'Q2 春季冻融限重期', springWeightPct: 15, linearWeightPct: 25, actualCad: 285_000 },
  { quarter: 'Q3', labelEn: 'Q3 Summer Ramp', labelZh: 'Q3 夏季复工爬坡', springWeightPct: 25, linearWeightPct: 25, actualCad: 540_000 },
  { quarter: 'Q4', labelEn: 'Q4 Winterization', labelZh: 'Q4 冬季备货冲刺', springWeightPct: 35, linearWeightPct: 25, actualCad: 495_000 },
];

export interface UseRebateSimulatorResult {
  readonly calcMode: RebateCalcMode;
  readonly setCalcMode: (mode: RebateCalcMode) => void;
  readonly hasSimulatedInvoice: boolean;
  readonly toggleSimulatedInvoice: () => void;
  readonly hasSimulatedPartsRestock: boolean;
  readonly toggleSimulatedPartsRestock: () => void;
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
  readonly q2CumulativeActualCad: number;
  readonly q2ExpectedTargetCad: number;
  readonly q2PaceStatus: 'ON_TRACK' | 'AT_RISK';
}

function computeIncrementalRebate(volume: number): number {
  let total = 0;
  for (const tier of REBATE_TIERS) {
    if (volume <= tier.minCad) continue;
    const upper = tier.maxCad === null ? volume : Math.min(volume, tier.maxCad);
    const slice = Math.max(0, upper - tier.minCad);
    total += slice * tier.rate;
  }
  return total;
}

function computePartsIncrementalDiscount(volume: number): number {
  let total = 0;
  for (const tier of PARTS_OFF_INVOICE_TIERS) {
    if (volume <= tier.minCad) continue;
    const upper = tier.maxCad === null ? volume : Math.min(volume, tier.maxCad);
    const slice = Math.max(0, upper - tier.minCad);
    total += slice * tier.rate;
  }
  return total;
}

function resolveTier(volume: number): RebateTier {
  for (let i = REBATE_TIERS.length - 1; i >= 0; i -= 1) {
    if (volume >= REBATE_TIERS[i].minCad) {
      return REBATE_TIERS[i];
    }
  }
  return REBATE_TIERS[0];
}

function resolvePartsTier(volume: number): PartsTier {
  for (let i = PARTS_OFF_INVOICE_TIERS.length - 1; i >= 0; i -= 1) {
    if (volume >= PARTS_OFF_INVOICE_TIERS[i].minCad) {
      return PARTS_OFF_INVOICE_TIERS[i];
    }
  }
  return PARTS_OFF_INVOICE_TIERS[0];
}

export function useRebateSimulator(): UseRebateSimulatorResult {
  const [calcMode, setCalcMode] = useState<RebateCalcMode>('CLIFF_RETROACTIVE');
  const [hasSimulatedInvoice, setHasSimulatedInvoice] = useState<boolean>(false);
  const [hasSimulatedPartsRestock, setHasSimulatedPartsRestock] = useState<boolean>(false);
  const [quotaPacingMode, setQuotaPacingMode] = useState<QuotaPacingMode>('SPRING_BREAKUP');

  const ledgerEntries = useMemo<readonly LedgerEntry[]>(() => {
    if (!hasSimulatedInvoice) return INITIAL_LEDGER_ENTRIES;
    return [
      {
        id: 'inv-sim-400k',
        date: '2026-12-23',
        invoiceNo: 'INV-2026-1590 (SIM)',
        model: '6x G100-T4F Winter Pad Fleet Expansion',
        modelZh: '6 台 G100-T4F 第四季备货模拟单',
        units: 6,
        type: 'PURCHASE',
        amountCad: 400_000,
        status: 'SIMULATED',
      },
      ...INITIAL_LEDGER_ENTRIES,
    ];
  }, [hasSimulatedInvoice]);

  const netYtdCad = useMemo(
    () => ledgerEntries.reduce((sum, item) => sum + item.amountCad, 0),
    [ledgerEntries],
  );

  const activeTier = useMemo(() => resolveTier(netYtdCad), [netYtdCad]);
  const incrementalRebateCad = useMemo(() => computeIncrementalRebate(netYtdCad), [netYtdCad]);
  const cliffRebateCad = useMemo(() => netYtdCad * activeTier.rate, [netYtdCad, activeTier]);
  const rebateEarnedCad = calcMode === 'CLIFF_RETROACTIVE' ? cliffRebateCad : incrementalRebateCad;

  const partsYtdCad = PARTS_BASE_YTD_CAD + (hasSimulatedPartsRestock ? PARTS_SIM_RESTOCK_CAD : 0);
  const activePartsTier = useMemo(() => resolvePartsTier(partsYtdCad), [partsYtdCad]);
  const partsOffInvoiceDiscountCad = useMemo(
    () => computePartsIncrementalDiscount(partsYtdCad),
    [partsYtdCad],
  );
  const combinedBenefitCad = rebateEarnedCad + partsOffInvoiceDiscountCad;

  const quotaPct = Math.min(100, (netYtdCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100);
  const quotaRemainingCad = Math.max(0, ANNUAL_EXCLUSIVITY_QUOTA_CAD - netYtdCad);
  const nextTier = REBATE_TIERS.find((tier) => tier.minCad > netYtdCad);
  const nextTierDeltaCad = nextTier ? Math.max(0, nextTier.minCad - netYtdCad) : 0;

  // H1 (Q1 + Q2) cumulative actual: $520k + $285k = $805k CAD
  // Under Spring Breakup (25% + 15% = 40% of $2.0M = $800k) -> ON_TRACK
  // Under Linear (25% + 25% = 50% of $2.0M = $1,000k) -> false AT_RISK
  const q2CumulativeActualCad = SEASONAL_QUARTERS[0].actualCad + SEASONAL_QUARTERS[1].actualCad;
  const q2ExpectedWeightPct =
    quotaPacingMode === 'SPRING_BREAKUP'
      ? SEASONAL_QUARTERS[0].springWeightPct + SEASONAL_QUARTERS[1].springWeightPct
      : SEASONAL_QUARTERS[0].linearWeightPct + SEASONAL_QUARTERS[1].linearWeightPct;
  const q2ExpectedTargetCad = (ANNUAL_EXCLUSIVITY_QUOTA_CAD * q2ExpectedWeightPct) / 100;
  const q2PaceStatus: 'ON_TRACK' | 'AT_RISK' =
    q2CumulativeActualCad >= q2ExpectedTargetCad ? 'ON_TRACK' : 'AT_RISK';

  return {
    calcMode,
    setCalcMode,
    hasSimulatedInvoice,
    toggleSimulatedInvoice: () => setHasSimulatedInvoice((prev) => !prev),
    hasSimulatedPartsRestock,
    toggleSimulatedPartsRestock: () => setHasSimulatedPartsRestock((prev) => !prev),
    quotaPacingMode,
    setQuotaPacingMode,
    ledgerEntries,
    netYtdCad,
    activeTier,
    rebateEarnedCad,
    incrementalRebateCad,
    cliffRebateCad,
    partsYtdCad,
    activePartsTier,
    partsOffInvoiceDiscountCad,
    combinedBenefitCad,
    quotaPct,
    quotaRemainingCad,
    nextTierDeltaCad,
    q2CumulativeActualCad,
    q2ExpectedTargetCad,
    q2PaceStatus,
  };
}
