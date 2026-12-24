import * as React from 'react';
import {
  CheckCircle2,
  XCircle,
  Snowflake,
  FileCheck2,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatCad } from '@/lib/utils';
import type { WarrantyScenario } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';

export interface AdjudicationVerdictPanelProps {
  readonly scenario: WarrantyScenario;
  readonly coldWeatherOverride: boolean;
  readonly onToggleOverride: () => void;
  readonly finalPayout: number;
  readonly isSettled: boolean;
  readonly onSettle: () => void;
}

export const AdjudicationVerdictPanel: React.FC<AdjudicationVerdictPanelProps> = ({
  scenario,
  coldWeatherOverride,
  onToggleOverride,
  finalPayout,
  isSettled,
  onSettle,
}) => {
  const { t } = useLocale();
  const copy = t.scenarios[scenario.id];

  return (
    <Card className="flex flex-col justify-between p-6">
      <div className="space-y-5">
        <div className="space-y-2 border-b border-hairline pb-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-muted">
              {scenario.claimNumber} · {scenario.partNumber}
            </span>
            <Badge tone={scenario.verdictTone}>{copy.verdictLabel}</Badge>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink dark:text-zinc-100">
            {copy.partTitle}
          </h2>
          <p className="font-mono text-xs text-slate-muted">
            {t.warranty.faultCodePrefix} {copy.faultCode}
          </p>
          <p className="pt-1 text-sm leading-relaxed text-slate-muted dark:text-zinc-400">
            {copy.verdictSummary}
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {t.warranty.deterministicEval}
          </div>
          <div className="divide-y divide-hairline rounded-[8px] border border-hairline bg-canvas/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70">
            {scenario.checklist.map((item) => (
              <div key={item.ruleId} className="flex items-start gap-3 px-3.5 py-2.5">
                {item.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />
                )}
                <div className="min-w-0 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-muted">
                      {item.ruleId}
                    </span>
                    <span className="font-medium text-ink dark:text-zinc-100">
                      {item.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-muted dark:text-zinc-400">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {t.warranty.partsAndLabor}
          </div>
          <div className="overflow-x-auto rounded-[8px] border border-hairline dark:border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline bg-well font-mono text-[10px] uppercase tracking-wider text-slate-muted dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-3 py-2">{t.warranty.colItem}</th>
                  <th className="px-3 py-2 text-right">{t.warranty.colClaimed}</th>
                  <th className="px-3 py-2 text-right">{t.warranty.colApproved}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline bg-paper dark:divide-zinc-800 dark:bg-zinc-950">
                {scenario.lineItems.map((line) => (
                  <tr key={line.code}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-ink dark:text-zinc-100">
                        {line.description}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                        {line.code} · {line.ruleNote}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums text-slate-muted">
                      <div>{formatCad(line.claimedAmount)}</div>
                      <div className="text-[10px]">{line.claimedQty}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-ink dark:text-zinc-100">
                      <div
                        className={cn(
                          line.status === 'CAPPED' && 'text-amber-signal',
                          line.status === 'REJECTED' && 'text-crimson',
                        )}
                      >
                        {formatCad(line.approvedAmount)}
                      </div>
                      <div className="text-[10px] font-normal text-slate-muted">
                        {line.approvedQty}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {scenario.supportsColdWeatherOverride && (
          <div
            className={cn(
              'rounded-[8px] border p-4 transition-colors',
              coldWeatherOverride
                ? 'border-amber-signal bg-amber-tint/70 dark:bg-amber-signal/10'
                : 'border-hairline bg-canvas dark:border-zinc-800 dark:bg-zinc-900',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink dark:text-zinc-100">
                  <Snowflake className="h-3.5 w-3.5 text-amber-signal" />
                  {t.warranty.coldOverrideTitle}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-400">
                  {copy.overrideReason}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={coldWeatherOverride}
                onClick={onToggleOverride}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal',
                  coldWeatherOverride ? 'bg-amber-signal' : 'bg-zinc-300 dark:bg-zinc-700',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-spring',
                    coldWeatherOverride ? 'translate-x-5' : 'translate-x-0',
                  )}
                />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-4 border-t border-hairline pt-5 dark:border-zinc-800">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {t.warranty.finalAuthorized}
            </div>
            {coldWeatherOverride && (
              <div className="mt-0.5 font-mono text-[11px] text-amber-signal">
                {t.warranty.includesOverride}
              </div>
            )}
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-ink dark:text-zinc-100">
            {formatCad(finalPayout)}
          </div>
        </div>

        {isSettled ? (
          <div className="flex items-center gap-2.5 rounded-[6px] border border-moss/30 bg-moss-bg px-4 py-3 text-xs font-medium text-moss">
            <FileCheck2 className="h-4 w-4 shrink-0" />
            <span>{copy.settledMessage}</span>
          </div>
        ) : (
          <Button
            variant={
              scenario.verdictTone === 'crimson'
                ? 'danger'
                : coldWeatherOverride
                  ? 'amber'
                  : 'primary'
            }
            size="lg"
            className="w-full"
            onClick={onSettle}
          >
            {scenario.verdictTone === 'crimson' ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <FileCheck2 className="h-4 w-4" />
            )}
            {copy.actionLabel}
          </Button>
        )}
      </div>
    </Card>
  );
};
