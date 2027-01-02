import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Snowflake, TrendingUp, Truck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ACTION_QUEUE,
  ASSETS,
  DEALER_CONTEXT,
  INITIAL_LEDGER_ENTRIES,
  REBATE_TIERS,
  type ActionQueueItem,
} from '@/data/mockData';
import { formatCadCompact, formatCadWhole } from '@/lib/utils';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import type { CanonicalHomePulse } from '@/api/fieldtwinApi';

export interface AlbertaFieldPulseProps {
  readonly items?: readonly ActionQueueItem[];
  readonly homePulse?: CanonicalHomePulse | null;
}

export const AlbertaFieldPulse: React.FC<AlbertaFieldPulseProps> = ({
  items = ACTION_QUEUE,
  homePulse,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';
  const fallbackNetYtdCad = INITIAL_LEDGER_ENTRIES.reduce((sum, entry) => sum + entry.amountCad, 0);
  const liveNetYtdCad =
    homePulse?.rebateSummary?.salesNetTotalCad !== undefined &&
    Number(homePulse.rebateSummary.salesNetTotalCad) > 0
      ? Number(homePulse.rebateSummary.salesNetTotalCad)
      : homePulse?.rebateSummary?.ytdQualifyingCad !== undefined &&
          Number(homePulse.rebateSummary.ytdQualifyingCad) > 0
        ? Number(homePulse.rebateSummary.ytdQualifyingCad)
        : fallbackNetYtdCad;
  const netYtdCad = liveNetYtdCad;
  const liveFleetUnits =
    homePulse?.assets && homePulse.assets.length > 0
      ? Math.max(DEALER_CONTEXT.activeFleetUnits, homePulse.assets.length)
      : DEALER_CONTEXT.activeFleetUnits;
  const currentTier = [...REBATE_TIERS].reverse().find((tier) => netYtdCad >= tier.minCad) ?? REBATE_TIERS[0];
  const nextTier = REBATE_TIERS.find((tier) => tier.minCad > netYtdCad);
  const nextTierDeltaCad = nextTier ? Math.max(0, nextTier.minCad - netYtdCad) : 0;
  const nextTierProgressPct = nextTier ? Math.min(100, (netYtdCad / nextTier.minCad) * 100) : 100;

  const liveQueueItems: readonly ActionQueueItem[] = React.useMemo(() => {
    const liveQueue = homePulse?.actionQueue;
    if (!liveQueue || liveQueue.length === 0) return items;
    return items.map((base, idx) => {
      const live = liveQueue[idx];
      if (!live) return base;
      const liveRefPrefix = live.ref ? `${live.ref} · ` : '';
      return {
        ...base,
        tag: live.status || base.tag,
        title: live.summary ? `${liveRefPrefix}${live.summary}` : base.title,
        timestamp: live.kind ? `${live.kind} · PG16` : base.timestamp,
      };
    });
  }, [items, homePulse?.actionQueue]);

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* 62% Left: Live Alberta Field Dispatch + Priority Action Queue */}
      <Card className="overflow-hidden lg:col-span-7">
        <div className="relative h-44 w-full overflow-hidden border-b border-hairline dark:border-zinc-800">
          <img
            src={ASSETS.fieldRedDeerPad}
            alt="Red Deer Alberta Winter Oilfield Jobsite at -28C"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-rail/90 via-rail/60 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-between p-5 text-white">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-amber-signal px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                <Snowflake className="h-3 w-3" />
                {t.home.coldAdvisory}
              </span>
              <span className="font-mono text-[11px] text-zinc-300">
                {isZh ? '阿尔伯塔省 · 红鹿 14 号井场' : 'RED DEER PAD #14, AB'}
              </span>
              {homePulse?.actionQueue && homePulse.actionQueue.length > 0 && (
                <span className="rounded bg-emerald-900/80 px-1.5 py-0.5 font-mono text-[10px] text-emerald-200">
                  {`PG16 · ${homePulse.actionQueue.length}`}
                </span>
              )}
            </div>
            <div className="max-w-md">
              <h2 className="font-display text-xl font-semibold leading-snug text-white">
                {t.home.dispatchQueueTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-200">
                {t.home.dispatchQueueSub}
              </p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-hairline dark:divide-zinc-800">
          {liveQueueItems
            .filter((item) => persona.canSeeRebates || !item.routeTo.startsWith('/rebates'))
            .map((item, idx) => {
            const copy = t.queue[item.id as 'q-1' | 'q-2' | 'q-3'];
            const liveEvt = homePulse?.actionQueue?.[idx];
            const canFollow = item.routeTo.startsWith('/rebates')
              ? persona.canSeeRebates
              : persona.canSeePricing;
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-canvas/70 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-900/60"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={item.tone}>{copy?.tag ?? item.tag}</Badge>
                    {liveEvt?.status && (
                      <Badge tone="neutral">{liveEvt.status}</Badge>
                    )}
                    <span className="font-mono text-[11px] text-slate-muted">
                      {liveEvt?.ref ? `${liveEvt.ref} · PG16` : (copy?.timestamp ?? item.timestamp)}
                    </span>
                  </div>
                  <div className="truncate text-sm font-medium text-ink dark:text-zinc-100">
                    {copy?.title ?? item.title}
                  </div>
                  <div className="text-xs text-slate-muted dark:text-zinc-400">
                    {copy?.location ?? item.location}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold tabular-nums text-ink dark:text-zinc-100">
                      {persona.canSeePricing
                        ? item.financialImpact
                        : isZh
                          ? '价格已屏蔽'
                          : 'MASKED'}
                    </div>
                  </div>
                  {canFollow ? (
                    <Link to={item.routeTo}>
                      <Button variant="secondary" size="sm">
                        {copy?.ctaLabel ?? item.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  ) : (
                    <Badge tone="neutral">{isZh ? '仅工程视角' : 'Eng View'}</Badge>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 38% Right: Dealer A FY26 Contract Pulse (Masked for roles without commercial rebate rights) */}
      <Card className="flex flex-col justify-between p-6 lg:col-span-5">
        {!persona.canSeeRebates ? (
          <div className="flex h-full flex-col justify-between space-y-5">
            <div className="space-y-3">
              <Badge tone="neutral">
                <Lock className="h-3 w-3" />
                {isZh ? '商业返利与折扣已按角色屏蔽' : 'Commercial Rebates Masked'}
              </Badge>
              <h2 className="font-display text-xl font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `${persona.code} · ${persona.roleZh}数据边界`
                  : `${persona.code} · ${persona.roleEn} Scope`}
              </h2>
              <p className="text-sm leading-relaxed text-slate-muted">
                {isZh
                  ? '按最小权限原则，当前工程角色仅访问 3D BOM 热点、序列号设备运行小时与 SRT 工时基线，不透出经销商净采购额、阶梯返利与贷项单金额。'
                  : 'Under least-privilege RBAC, this engineering role sees 3D BOM hotspots, fleet runtime, and SRT standards while commercial spend and rebates stay masked.'}
              </p>
            </div>
            <div className="grid grid-cols-2 divide-x divide-hairline border-t border-hairline pt-4 dark:divide-zinc-800 dark:border-zinc-800">
              <div className="pr-4">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  <Truck className="h-3.5 w-3.5 text-ink dark:text-zinc-300" />
                  {t.home.serializedFleet}
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink dark:text-zinc-100">
                  {liveFleetUnits} {t.home.unitsSuffix}
                </div>
              </div>
              <div className="pl-4">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {t.home.autoAdjudicated}
                </div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-moss">
                  {DEALER_CONTEXT.autoAdjudicationRate}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                    {t.home.contractPulseLabel}
                  </span>
                  <h2 className="mt-1 font-display text-xl font-semibold text-ink dark:text-zinc-100">
                    {homePulse?.dealerContext?.dealerName ?? DEALER_CONTEXT.dealerName}
                  </h2>
                </div>
                <Badge tone="moss">{t.home.activeExclusive}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    {t.home.ytdNetPurchases}
                  </span>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink dark:text-zinc-100">
                    {formatCadCompact(netYtdCad)}
                  </div>
                  <span className="font-mono text-[10px] text-moss">
                    {isZh ? currentTier.shortZh : currentTier.name.split(' · ')[0].toUpperCase()} ({currentTier.badge})
                  </span>
                </div>

                <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    {t.home.toTier3Cliff}
                  </span>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-signal">
                    {formatCadWhole(nextTierDeltaCad)}
                  </div>
                  <span className="font-mono text-[10px] text-slate-muted">
                    {t.home.unlocksRetro}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-[8px] border border-hairline bg-paper p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-100">
                    <TrendingUp className="h-3.5 w-3.5 text-amber-signal" />
                    {t.home.tier3CliffTitle}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-ink dark:text-zinc-100">
                    {nextTierProgressPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                  <div
                    className="h-full rounded-full bg-amber-signal"
                    style={{ width: `${nextTierProgressPct}%` }}
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-400">
                  {t.home.tier3CliffDesc}
                </p>
              </div>

              <div className="grid grid-cols-2 divide-x divide-hairline border-t border-hairline pt-4 dark:divide-zinc-800 dark:border-zinc-800">
                <div className="pr-4">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    <Truck className="h-3.5 w-3.5 text-ink dark:text-zinc-300" />
                    {t.home.serializedFleet}
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink dark:text-zinc-100">
                    {liveFleetUnits} {t.home.unitsSuffix}
                  </div>
                </div>
                <div className="pl-4">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                    {t.home.autoAdjudicated}
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-moss">
                    {DEALER_CONTEXT.autoAdjudicationRate}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-hairline pt-4 dark:border-zinc-800">
              <Link to="/rebates" className="block">
                <Button variant="primary" size="md" className="w-full">
                  {t.home.openRebatesSimulatorBtn}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </>
        )}
      </Card>
    </section>
  );
};
