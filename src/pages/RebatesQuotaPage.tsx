import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  PlusCircle,
  RotateCcw,
  TrendingUp,
  Award,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Code2,
  ShieldCheck,
  Layers,
  CalendarRange,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatCad, formatCadCompact, formatCadWhole } from '@/lib/utils';
import {
  ANNUAL_EXCLUSIVITY_QUOTA_CAD,
  DEALER_CONTEXT,
  REBATE_TIERS,
} from '@/data/mockData';
import {
  PARTS_OFF_INVOICE_TIERS,
  SEASONAL_QUARTERS,
  useRebateSimulator,
} from '@/hooks/useRebateSimulator';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';

export interface RebatesQuotaPageProps {
  readonly className?: string;
}

export const RebatesQuotaPage: React.FC<RebatesQuotaPageProps> = ({
  className,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';
  const backLabel =
    persona.id === 'p1'
      ? t.rebates.backToHome
      : isZh
        ? `返回 ${persona.roleZh}工作台`
        : `Back to ${persona.roleEn}`;
  const [showRuleJson, setShowRuleJson] = React.useState(false);
  const {
    calcMode,
    setCalcMode,
    hasSimulatedInvoice,
    toggleSimulatedInvoice,
    hasSimulatedPartsRestock,
    toggleSimulatedPartsRestock,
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
  } = useRebateSimulator();

  return (
    <div className={className ?? 'space-y-6'}>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link
            to={persona.defaultRoute}
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-muted hover:text-ink dark:hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl dark:text-zinc-100">
            {t.rebates.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-muted">
            {DEALER_CONTEXT.dealerName} · {DEALER_CONTEXT.agreementId} · {t.rebates.subtitleSuffix}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-[6px] border border-hairline bg-paper p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => setCalcMode('INCREMENTAL')}
              className={cn(
                'rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-medium transition-colors',
                calcMode === 'INCREMENTAL'
                  ? 'bg-rail text-white'
                  : 'text-slate-muted hover:text-ink',
              )}
            >
              {t.rebates.modeIncremental}
            </button>
            <button
              type="button"
              onClick={() => setCalcMode('CLIFF_RETROACTIVE')}
              className={cn(
                'rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-medium transition-colors',
                calcMode === 'CLIFF_RETROACTIVE'
                  ? 'bg-rail text-white'
                  : 'text-slate-muted hover:text-ink',
              )}
            >
              {t.rebates.modeCliff}
            </button>
          </div>

          <Button
            variant={hasSimulatedInvoice ? 'secondary' : 'amber'}
            size="md"
            onClick={toggleSimulatedInvoice}
          >
            {hasSimulatedInvoice ? (
              <>
                <RotateCcw className="h-4 w-4" />
                {t.rebates.resetSimulated}
              </>
            ) : (
              <>
                <PlusCircle className="h-4 w-4" />
                {t.rebates.simulateOrder}
              </>
            )}
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                {t.rebates.netYtdLabel}
              </span>
              <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-ink sm:text-4xl dark:text-zinc-100">
                {formatCad(netYtdCad)}
              </div>
            </div>
            <Badge tone={activeTier.id === 't3' ? 'moss' : 'amber'}>
              {isZh ? activeTier.nameZh : activeTier.name} · {activeTier.badge}
            </Badge>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {REBATE_TIERS.map((tier) => {
              const reached = netYtdCad >= tier.minCad;
              const isCurrent = tier.id === activeTier.id;
              return (
                <div
                  key={tier.id}
                  className={cn(
                    'rounded-[8px] border p-3 transition-colors',
                    isCurrent
                      ? 'border-amber-signal bg-amber-tint/70 dark:bg-amber-signal/15'
                      : reached
                        ? 'border-moss/30 bg-moss-bg/60 dark:bg-moss/10'
                        : 'border-hairline bg-canvas dark:border-zinc-800 dark:bg-zinc-900',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-ink dark:text-zinc-100">
                      {tier.badge}
                    </span>
                    <span className="text-[10px] text-slate-muted">
                      {tier.minCad === 0 ? '$0 CAD+' : `${formatCadCompact(tier.minCad)}+`}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-ink dark:text-zinc-200">
                    {isZh ? tier.nameZh : tier.name}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 text-xs dark:border-zinc-800">
            {nextTierDeltaCad > 0 ? (
              <span className="flex items-center gap-1.5 text-amber-signal">
                <TrendingUp className="h-4 w-4" />
                {t.rebates.onlyPrefix}{' '}
                <strong className="font-mono">{formatCad(nextTierDeltaCad)}</strong>{' '}
                {t.rebates.neededForTier3}
              </span>
            ) : (
              <span className="flex items-center gap-1.5 font-medium text-moss">
                <Award className="h-4 w-4" />
                {t.rebates.tier3Unlocked}
              </span>
            )}
            <span className="font-mono text-[11px] text-slate-muted">
              {t.rebates.deltaVsIncremental}{' '}
              {formatCad(cliffRebateCad - incrementalRebateCad)}
            </span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                  {t.rebates.accruedRebate} (
                  {isZh
                    ? calcMode === 'CLIFF_RETROACTIVE'
                      ? '全额追溯 · CLIFF_RETROACTIVE'
                      : '超额累进 · INCREMENTAL'
                    : calcMode}
                  )
                </span>
                <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-moss">
                  {formatCad(rebateEarnedCad)}
                </div>
              </div>
              <Badge tone="neutral">{t.rebates.fy26Accrual}</Badge>
            </div>

            <div className="space-y-2 rounded-[8px] border border-hairline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink dark:text-zinc-100">
                  {t.rebates.exclusivityQuota} ({formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)})
                </span>
                <span className="font-mono font-semibold tabular-nums text-ink dark:text-zinc-100">
                  {quotaPct.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                <div
                  style={{ width: `${quotaPct}%` }}
                  className={cn(
                    'h-full rounded-full transition-all duration-500 ease-spring',
                    quotaPct >= 100 ? 'bg-moss' : 'bg-amber-signal',
                  )}
                />
              </div>
              <p className="text-[11px] text-slate-muted">
                {quotaRemainingCad === 0
                  ? t.rebates.exclusivitySecured
                  : `${formatCad(quotaRemainingCad)} ${t.rebates.exclusivityRemainingSuffix}`}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-[6px] border border-hairline bg-paper px-3.5 py-2.5 text-[11px] text-slate-muted dark:border-zinc-800 dark:bg-zinc-950">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
            <span>{t.rebates.creditReturnNotice}</span>
          </div>
        </Card>
      </div>

      {/* V5.4 (U1): Dual-Track tier_programs[] Interactive Simulator + Spring Breakup Seasonal Quota Pace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6" data-testid="dual-track-parts-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-amber-signal" />
              <div>
                <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh
                    ? '备件轨道独立试算（PARTS_FY26 · 下单即扣）'
                    : 'Parts Track Simulator (PARTS_FY26 · Off-Invoice)'}
                </h2>
                <p className="font-mono text-[10px] text-slate-muted">
                  tier_programs[1] · OFF_INVOICE · INCREMENTAL
                </p>
              </div>
            </div>
            <Button
              variant={hasSimulatedPartsRestock ? 'secondary' : 'amber'}
              size="sm"
              onClick={toggleSimulatedPartsRestock}
              data-testid="toggle-parts-restock-btn"
            >
              {hasSimulatedPartsRestock ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isZh ? '撤销 +$120k 备件补库' : 'Reset +$120k Restock'}
                </>
              ) : (
                <>
                  <PlusCircle className="h-3.5 w-3.5" />
                  {isZh ? '模拟 +$120k 备件补库' : 'Simulate +$120k Restock'}
                </>
              )}
            </Button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {PARTS_OFF_INVOICE_TIERS.map((pt) => {
              const isCurrent = pt.id === activePartsTier.id;
              return (
                <div
                  key={pt.id}
                  className={cn(
                    'rounded-[6px] border px-2.5 py-2 transition-colors',
                    isCurrent
                      ? 'border-amber-signal bg-amber-tint/70 dark:bg-amber-signal/15'
                      : 'border-hairline bg-canvas dark:border-zinc-800 dark:bg-zinc-900',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-ink dark:text-zinc-100">{pt.badge}</span>
                    <span className="text-[10px] text-slate-muted">
                      {pt.minCad === 0 ? '$0+' : `${formatCadCompact(pt.minCad)}+`}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-ink dark:text-zinc-200">
                    {isZh ? pt.nameZh : pt.name}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-[8px] border border-hairline bg-canvas px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? '备件净采购额' : 'Parts YTD'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink dark:text-zinc-100" data-testid="parts-ytd-value">
                {formatCadWhole(partsYtdCad)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? '随单直扣累计' : 'Off-Invoice Disc.'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-moss" data-testid="parts-discount-value">
                {formatCad(partsOffInvoiceDiscountCad)}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? '双轨综合收益' : 'Combined FY26'}
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-amber-signal" data-testid="combined-benefit-value">
                {formatCad(combinedBenefitCad)}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-6" data-testid="spring-breakup-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-amber-signal" />
              <div>
                <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh
                    ? '春季冻融季配额节奏校验（Spring Breakup）'
                    : 'Seasonal Quota Pacing (Spring Breakup)'}
                </h2>
                <p className="font-mono text-[10px] text-slate-muted">
                  exclusivity_quota.quarterly_weight_pct · Alberta Road Bans
                </p>
              </div>
            </div>
            <div className="inline-flex rounded-[6px] border border-hairline bg-canvas p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setQuotaPacingMode('SPRING_BREAKUP')}
                data-testid="pacing-spring-btn"
                className={cn(
                  'rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-medium transition-colors',
                  quotaPacingMode === 'SPRING_BREAKUP'
                    ? 'bg-rail text-white'
                    : 'text-slate-muted hover:text-ink',
                )}
              >
                {isZh ? '冻融季权重' : 'Spring Breakup'}
              </button>
              <button
                type="button"
                onClick={() => setQuotaPacingMode('LINEAR')}
                data-testid="pacing-linear-btn"
                className={cn(
                  'rounded-[4px] px-2.5 py-1 font-mono text-[10px] font-medium transition-colors',
                  quotaPacingMode === 'LINEAR'
                    ? 'bg-rail text-white'
                    : 'text-slate-muted hover:text-ink',
                )}
              >
                {isZh ? '线性均摊 25%' : 'Linear 25%'}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {SEASONAL_QUARTERS.map((q) => {
              const weightPct =
                quotaPacingMode === 'SPRING_BREAKUP' ? q.springWeightPct : q.linearWeightPct;
              const targetCad = (ANNUAL_EXCLUSIVITY_QUOTA_CAD * weightPct) / 100;
              const ratio = Math.min(100, (q.actualCad / targetCad) * 100);
              const met = q.actualCad >= targetCad;
              return (
                <div
                  key={q.quarter}
                  className={cn(
                    'rounded-[6px] border px-2.5 py-2',
                    q.quarter === 'Q2' && !met
                      ? 'border-crimson/40 bg-crimson-bg/40'
                      : 'border-hairline bg-canvas dark:border-zinc-800 dark:bg-zinc-900',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-ink dark:text-zinc-100">{q.quarter}</span>
                    <span className="text-slate-muted">{weightPct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                    <div
                      style={{ width: `${ratio}%` }}
                      className={cn('h-full rounded-full', met ? 'bg-moss' : 'bg-crimson')}
                    />
                  </div>
                  <div className="mt-1 font-mono text-[10px] tabular-nums text-slate-muted">
                    {formatCadCompact(q.actualCad)} / {formatCadCompact(targetCad)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-canvas px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            <span className="font-mono text-[11px] text-ink dark:text-zinc-200">
              {isZh
                ? `H1 实绩 ${formatCadCompact(q2CumulativeActualCad)} vs 门槛 ${formatCadCompact(q2ExpectedTargetCad)}`
                : `H1 Actual ${formatCadCompact(q2CumulativeActualCad)} vs Target ${formatCadCompact(q2ExpectedTargetCad)}`}
            </span>
            <Badge
              tone={q2PaceStatus === 'ON_TRACK' ? 'moss' : q2PaceStatus === 'WATCH' ? 'amber' : 'crimson'}
              data-testid="q2-pace-badge"
            >
              {q2PaceStatus === 'ON_TRACK'
                ? isZh
                  ? 'ON_TRACK · 避免 Q2 误警'
                  : 'ON_TRACK · No False Alert'
                : q2PaceStatus === 'WATCH'
                  ? isZh
                    ? 'WATCH · 低于线性目标'
                    : 'WATCH · Below Linear Target'
                  : isZh
                    ? 'AT_RISK · 线性模型误报'
                    : 'AT_RISK · Linear False Alert'}
            </Badge>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-signal" />
            <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? '独家代理治理条款与例外口径' : 'Exclusivity Governance & Carve-Out Rules'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowRuleJson((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-hairline bg-canvas px-2.5 py-1 font-mono text-[11px] font-medium text-ink transition-colors hover:bg-well dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <Code2 className="h-3.5 w-3.5 text-amber-signal" />
            {isZh ? '可执行规则 JSON' : 'Rule JSON'}
            {showRuleJson ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '大客户直采例外 (House Accounts)' : 'House Accounts Carve-Out'}
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? `${DEALER_CONTEXT.houseAccountCreditPct}% 计入配额 · ${DEALER_CONTEXT.houseAccountCommissionPct}% 服务分佣 · 返利剔除`
                : `${DEALER_CONTEXT.houseAccountCreditPct}% Quota Credit · ${DEALER_CONTEXT.houseAccountCommissionPct}% Service Comm. · Rebate Excl.`}
            </div>
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '最低备件库存要求' : 'Minimum Parts Stock'}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 font-mono text-xs font-semibold text-moss">
              <span>{formatCadCompact(DEALER_CONTEXT.partsStockCurrentCad)} / {formatCadCompact(DEALER_CONTEXT.partsStockRequiredCad)}</span>
              <Badge tone="moss">{isZh ? '达标' : 'MET'}</Badge>
            </div>
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '宽限期与补差保底' : 'Cure Period & Buy-Up'}
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? `${DEALER_CONTEXT.curePeriodDays} 天窗口 · 100% 补差保独家`
                : `${DEALER_CONTEXT.curePeriodDays}-Day Window · 100% Buy-Up`}
            </div>
          </div>
        </div>

        {/* V5.4 OFBiz AgreementProductAppl + R33 Dual-Track Tiers / Spring Breakup / ERP Outbox */}
        <div className="mt-3 rounded-[6px] border border-hairline bg-canvas/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh
                ? '协议版本 SKU 专属净价与返利资格（AgreementProductAppl · V5.4）'
                : 'Contractual SKU Net Price & Rebate Eligibility (AgreementProductAppl · V5.4)'}
            </span>
            <span className="font-mono text-[10px] text-slate-muted">
              {DEALER_CONTEXT.agreementId} · v2
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <span className="font-semibold text-ink dark:text-zinc-100">G100-T4F</span>
              <span className="tabular-nums text-moss">{formatCadWhole(38500)} CAD · {isZh ? '计入返利' : 'ELIGIBLE'}</span>
            </div>
            <div className="flex items-center justify-between rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <span className="font-semibold text-ink dark:text-zinc-100">BF-4LTHB7P</span>
              <span className="tabular-nums text-moss">{formatCadWhole(29800)} CAD · {isZh ? '计入返利' : 'ELIGIBLE'}</span>
            </div>
            <div className="flex items-center justify-between rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <span className="font-semibold text-ink dark:text-zinc-100">DEMO_UNIT</span>
              <span className="text-amber-signal">{isZh ? '展车剔除返利' : 'EXCLUDED'}</span>
            </div>
          </div>
        </div>

        {showRuleJson && (
          <pre className="mt-4 overflow-x-auto rounded-[6px] border border-hairline bg-rail p-4 font-mono text-[11px] leading-relaxed text-zinc-200">
{JSON.stringify(
  {
    schema_version: '1.1.0',
    agreement_meta: {
      agreement_code: DEALER_CONTEXT.agreementId,
      version: 2,
      currency: 'CAD',
      exclusivity_type: 'EXCLUSIVE',
    },
    discount_policy: {
      tier_programs: [
        {
          program_code: 'WHOLEGOODS_FY26',
          eligible_categories: ['WHOLEGOODS'],
          discount_mode: 'RETROACTIVE_REBATE',
          tier_calc_method: calcMode,
          tiers: REBATE_TIERS.map((tier) => ({
            tier_code: tier.id.toUpperCase(),
            min_amount: tier.minCad,
            discount_rate_pct: Number((tier.rate * 100).toFixed(1)),
          })),
        },
        {
          program_code: 'PARTS_FY26',
          eligible_categories: ['PARTS'],
          discount_mode: 'OFF_INVOICE',
          tier_calc_method: 'INCREMENTAL',
          tiers: PARTS_OFF_INVOICE_TIERS.map((pt) => ({
            tier_code: pt.id.toUpperCase(),
            min_amount: pt.minCad,
            discount_rate_pct: Number((pt.rate * 100).toFixed(1)),
          })),
        },
      ],
    },
    exclusivity_quota: {
      annual_minimum_amount: ANNUAL_EXCLUSIVITY_QUOTA_CAD,
      minimum_parts_stock_amount: DEALER_CONTEXT.partsStockRequiredCad,
      house_account_attainment_credit_pct: DEALER_CONTEXT.houseAccountCreditPct,
      house_account_commission_pct: DEALER_CONTEXT.houseAccountCommissionPct,
      cure_period_days: DEALER_CONTEXT.curePeriodDays,
      quarterly_weight_pct: quotaPacingMode === 'SPRING_BREAKUP' ? [25, 15, 25, 35] : [25, 25, 25, 25],
    },
    warranty_policy: {
      stock_grace_limit_months: DEALER_CONTEXT.stockGraceMonths,
      rental_fleet_auto_start: true,
      approved_hourly_rate: 125.0,
      require_maintenance_log_above_hours: 500,
      retainer_free_radius_km: 200,
      travel_max_claim_cap_amount: 250.0,
      first_line_override_cap_amount: 250.0,
      rma_required_above_part_cost: 250.0,
      pass_through_oems: [
        'Kubota (36m/3000h)',
        'Stamford (24m/2000h)',
        'Kohler (36m/3000h)',
        'Nidec Leroy-Somer (24m/2000h)',
        'ComAp (24m/2000h)',
      ],
      fallback_policy: {
        allow_whole_unit_claim: true,
        unlisted_part_action: 'ROUTE_TO_HUMAN_REVIEW',
        missing_srt_action: 'APPLY_DEFAULT_CAP_THEN_REVIEW',
        default_labor_cap_hours: 2.0,
        ai_advisory_wear_check: true,
      },
    },
  },
  null,
  2,
)}
          </pre>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5 dark:border-zinc-800">
          <h2 className="font-display text-base font-semibold text-ink dark:text-zinc-100">
            {t.rebates.ledgerTitle}
          </h2>
          <span className="font-mono text-[11px] text-slate-muted">
            {ledgerEntries.length} {t.rebates.postedEventsSuffix}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-well font-mono text-[10px] uppercase tracking-wider text-slate-muted dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-5 py-2.5">{t.rebates.colDate}</th>
                <th className="px-5 py-2.5">{t.rebates.colDoc}</th>
                <th className="px-5 py-2.5">{t.rebates.colDesc}</th>
                <th className="px-5 py-2.5 text-right">{t.rebates.colUnits}</th>
                <th className="px-5 py-2.5 text-right">{t.rebates.colNet}</th>
                <th className="px-5 py-2.5 text-right">{t.rebates.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-paper dark:divide-zinc-800 dark:bg-zinc-950">
              {ledgerEntries.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    row.status === 'SIMULATED' && 'bg-amber-tint/50 dark:bg-amber-signal/10',
                  )}
                >
                  <td className="whitespace-nowrap px-5 py-3 font-mono tabular-nums text-slate-muted">
                    {row.date}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono font-medium tabular-nums text-ink dark:text-zinc-100">
                    {row.invoiceNo}
                  </td>
                  <td className="px-5 py-3 text-ink dark:text-zinc-200">
                    {isZh ? (row.modelZh ?? row.model) : row.model}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-mono tabular-nums text-slate-muted">
                    {row.units > 0 ? `+${row.units}` : row.units}
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-5 py-3 text-right font-mono font-semibold tabular-nums',
                      row.amountCad < 0 ? 'text-crimson' : 'text-ink dark:text-zinc-100',
                    )}
                  >
                    {formatCad(row.amountCad)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <Badge
                      tone={
                        row.status === 'REVERSED'
                          ? 'crimson'
                          : row.status === 'SIMULATED'
                            ? 'amber'
                            : 'moss'
                      }
                    >
                      {isZh
                        ? row.status === 'POSTED'
                          ? '已过账'
                          : row.status === 'REVERSED'
                            ? '已冲销'
                            : '模拟试算'
                        : row.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
