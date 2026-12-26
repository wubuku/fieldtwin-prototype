import { useState, useMemo } from 'react';
import {
  INITIAL_LEDGER_ENTRIES,
  REBATE_TIERS,
  ANNUAL_EXCLUSIVITY_QUOTA_CAD,
  type LedgerEntry,
  type RebateTier,
} from '@/data/mockData';

export type RebateCalcMode = 'INCREMENTAL' | 'CLIFF_RETROACTIVE';

export interface UseRebateSimulatorResult {
  readonly calcMode: RebateCalcMode;
  readonly setCalcMode: (mode: RebateCalcMode) => void;
  readonly hasSimulatedInvoice: boolean;
  readonly toggleSimulatedInvoice: () => void;
  readonly ledgerEntries: readonly LedgerEntry[];
  readonly netYtdCad: number;
  readonly activeTier: RebateTier;
  readonly rebateEarnedCad: number;
  readonly incrementalRebateCad: number;
  readonly cliffRebateCad: number;
  readonly quotaPct: number;
  readonly quotaRemainingCad: number;
  readonly nextTierDeltaCad: number;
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

function resolveTier(volume: number): RebateTier {
  for (let i = REBATE_TIERS.length - 1; i >= 0; i -= 1) {
    if (volume >= REBATE_TIERS[i].minCad) {
      return REBATE_TIERS[i];
    }
  }
  return REBATE_TIERS[0];
}

export function useRebateSimulator(): UseRebateSimulatorResult {
  const [calcMode, setCalcMode] = useState<RebateCalcMode>('CLIFF_RETROACTIVE');
  const [hasSimulatedInvoice, setHasSimulatedInvoice] = useState<boolean>(false);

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

  const quotaPct = Math.min(100, (netYtdCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100);
  const quotaRemainingCad = Math.max(0, ANNUAL_EXCLUSIVITY_QUOTA_CAD - netYtdCad);
  const nextTier = REBATE_TIERS.find((tier) => tier.minCad > netYtdCad);
  const nextTierDeltaCad = nextTier ? Math.max(0, nextTier.minCad - netYtdCad) : 0;

  return {
    calcMode,
    setCalcMode,
    hasSimulatedInvoice,
    toggleSimulatedInvoice: () => setHasSimulatedInvoice((prev) => !prev),
    ledgerEntries,
    netYtdCad,
    activeTier,
    rebateEarnedCad,
    incrementalRebateCad,
    cliffRebateCad,
    quotaPct,
    quotaRemainingCad,
    nextTierDeltaCad,
  };
}
