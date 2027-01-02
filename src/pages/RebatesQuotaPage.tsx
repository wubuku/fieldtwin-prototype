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
  Building2,
  Handshake,
  Lock,
  ArrowRight,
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
import { SAMPLE_AGREEMENT_RULE } from '@/domain/rule-engine/sampleRule';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { fieldtwinApi } from '@/api/fieldtwinApi';

export interface RebatesQuotaPageProps {
  readonly className?: string;
}

export const RebatesQuotaPage: React.FC<RebatesQuotaPageProps> = ({
  className,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const { tenant, modules, toggleModule, maskingPolicy, setTenantId } = useTenantModule();
  const isZh = locale === 'zh';

  const [liveSummary, setLiveSummary] = React.useState<{
    readonly netYtdCad?: number;
    readonly accruedRebateCad?: number;
    readonly ledgerCount?: number;
    readonly agreementNo?: string;
    readonly activeTier?: string;
    readonly ledger?: ReadonlyArray<{
      readonly invoiceNo: string;
      readonly track: string;
      readonly descriptionZh: string;
      readonly descriptionEn: string;
      readonly postingDate: string;
      readonly amountCad?: number;
    }>;
  } | null>(null);
  const [serverEvalRebateCad, setServerEvalRebateCad] = React.useState<number | null>(null);
  const [postedLedgerNo, setPostedLedgerNo] = React.useState<string | null>(null);
  const [postingLedger, setPostingLedger] = React.useState(false);
  const [complianceHolds, setComplianceHolds] = React.useState<{
    readonly wcbHoldActive?: boolean;
    readonly arCreditHoldActive?: boolean;
    readonly activeForceMajeureCode?: string | null;
    readonly wholeGoodsShipmentBlocked?: boolean;
    readonly subcontractorDispatchBlocked?: boolean;
  } | null>(null);

  const hydrateLiveSummary = React.useCallback(async () => {
    if (!modules.rebateQuota) return;
    const ctx = { tenantId: tenant.id, personaId: persona.id };
    const [res, holdsRes] = await Promise.all([
      fieldtwinApi.getRebatesSummary(ctx),
      fieldtwinApi.getComplianceHolds('DLR-001', ctx),
    ]);
    if (holdsRes.ok && holdsRes.data) {
      setComplianceHolds(holdsRes.data);
    }
    if (!res.ok || !res.data) return;
    const d = res.data as Record<string, unknown>;
    const rawLedger = Array.isArray(d.ledger)
      ? d.ledger
      : Array.isArray(d.ledgerEntries)
        ? d.ledgerEntries
        : [];
    const parsedLedger = rawLedger.map((item) => {
      const r = item as Record<string, unknown>;
      return {
        invoiceNo: String(r.invoiceNo ?? ''),
        track: String(r.track ?? 'WHOLEGOODS_FY26'),
        descriptionZh: String(r.descriptionZh ?? r.descriptionEn ?? ''),
        descriptionEn: String(r.descriptionEn ?? r.descriptionZh ?? ''),
        postingDate: String(r.postingDate ?? ''),
        amountCad: typeof r.amountCad === 'number' ? r.amountCad : undefined,
      };
    });
    const qVol =
      typeof d.qualifiedVolumeCad === 'number'
        ? d.qualifiedVolumeCad
        : typeof d.salesNetTotalCad === 'number'
          ? d.salesNetTotalCad
          : typeof d.ytdQualifyingCad === 'number'
            ? d.ytdQualifyingCad
            : undefined;
    setLiveSummary({
      netYtdCad: qVol,
      accruedRebateCad: typeof d.accruedRebateCad === 'number' ? d.accruedRebateCad : undefined,
      ledgerCount: parsedLedger.length > 0 ? parsedLedger.length : typeof d.ledgerCount === 'number' ? d.ledgerCount : undefined,
      agreementNo: typeof d.agreementNo === 'string' ? d.agreementNo : undefined,
      activeTier: typeof d.activeTier === 'string' ? d.activeTier : undefined,
      ledger: parsedLedger,
    });
  }, [tenant.id, persona.id, modules.rebateQuota]);

  React.useEffect(() => {
    let active = true;
    if (!modules.rebateQuota) return;
    void hydrateLiveSummary().then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [hydrateLiveSummary, modules.rebateQuota]);

  const handlePostLiveLedgerEntry = async () => {
    if (postingLedger) return;
    setPostingLedger(true);
    const seq = (liveSummary?.ledgerCount ?? 4) + 1;
    const invoiceNo = `INV-2026-PG${String(seq).padStart(3, '0')}`;
    const res = await fieldtwinApi.appendRebateLedgerEntry(
      {
        invoiceNo,
        track: 'WHOLEGOODS_FY26',
        descriptionZh: 'BF-4LTHB7P 高寒灯塔整机补单过账 (PG16 实盘)',
        descriptionEn: 'BF-4LTHB7P Cold-Weather Light Tower Restock Order (PG16 Live)',
        amountCad: 85000,
        houseAccountCarveout: false,
      },
      { tenantId: tenant.id, personaId: persona.id },
    );
    setPostingLedger(false);
    if (res.ok) {
      setPostedLedgerNo(invoiceNo);
      await hydrateLiveSummary();
    }
  };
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
    hasSimulatedReturnClawback,
    toggleSimulatedReturnClawback,
    hasSimulatedPartsRestock,
    toggleSimulatedPartsRestock,
    hasSimulatedUnitShortfall,
    toggleSimulatedUnitShortfall,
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
    nextTierUnitsDelta,
    q2CumulativeActualCad,
    q2ExpectedTargetCad,
    q2PaceStatus,
    hasSimulatedHouseAccount,
    toggleSimulatedHouseAccount,
    houseAccountAmountCad,
    houseAccountAttainmentCreditPct,
    houseAccountAttainmentCreditCad,
    houseAccountCommissionPct,
    houseAccountCommissionCad,
    houseAccountExcludedFromRebate,
    quotaPctBeforeHouseAccount,
  } = useRebateSimulator();

  const evaluateRebateOnServer = (overrides?: {
    calcMode?: 'INCREMENTAL' | 'CLIFF_RETROACTIVE';
    quotaPacingMode?: 'SPRING_BREAKUP' | 'LINEAR';
  }) => {
    const method = overrides?.calcMode ?? calcMode;
    const pacing = overrides?.quotaPacingMode ?? quotaPacingMode;
    void fieldtwinApi
      .evaluateRebateRule(
        {
          agreementNo: liveSummary?.agreementNo ?? 'AGR-CA-2026-DLR001',
          programs: [
            {
              programCode: 'WHOLEGOODS_FY26',
              qualifyingAmount: netYtdCad,
              qualifyingUnits: 18,
              calcMethodOverride: method,
            },
            {
              programCode: 'PARTS_FY26',
              qualifyingAmount: partsYtdCad,
              calcMethodOverride: 'INCREMENTAL',
            },
          ],
          seasonalQuota: {
            throughQuarter: 2,
            quarterlyActuals: [q2CumulativeActualCad * 0.45, q2CumulativeActualCad * 0.55, 0, 0],
            weightOverridePct: pacing === 'SPRING_BREAKUP' ? [25, 15, 25, 35] : [25, 25, 25, 25],
          },
        },
        { tenantId: tenant.id, personaId: persona.id },
      )
      .then((res) => {
        if (!res.ok || !res.data) return;
        const d = res.data as Record<string, unknown>;
        const total =
          typeof d.totalRebateCad === 'number'
            ? d.totalRebateCad
            : typeof d.wholegoodsRebateCad === 'number'
              ? d.wholegoodsRebateCad
              : null;
        if (total !== null) setServerEvalRebateCad(total);
      });
  };

  if (!modules.rebateQuota) {
    return (
      <div data-testid="module-disabled-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-amber-tint text-amber-signal">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <Badge tone="amber">MODULE_NOT_ENTITLED · rebateQuota = false</Badge>
              <h1 className="font-display text-lg font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `返利与配额模块未在租户「${tenant.nameZh}」中启用`
                  : `Rebates & Quota Module Is Disabled for "${tenant.nameEn}"`}
              </h1>
              <p className="text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '运行时模块守卫已拦截访问（tenant_module_entitlements.enabled = false）。当前租户按品类/套餐未开启阶梯返利与独家配额模块。'
                  : 'Runtime module guard blocked access (tenant_module_entitlements.enabled = false). This tenant does not have the Rebates & Quota extension enabled.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
                  variant="primary"
                  data-testid="enable-module-btn"
                  onClick={() => toggleModule('rebateQuota')}
                >
                  {isZh ? '一键启用返利配额模块 (rebateQuota)' : 'Enable Rebates & Quota Module'}
                </Button>
                <Link to="/telemetry">
                  <Button size="sm" variant="secondary">
                    {isZh ? '返回 GPS 与设备台账' : 'Back to GPS & Registry'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (!persona.canSeePricing || !persona.canSeeRebates) {
    return (
      <div data-testid="rebates-pricing-restricted-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-amber-tint text-amber-signal">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <Badge tone="amber">NO PRICING · RBAC_REBATES_RESTRICTED</Badge>
              <h1 className="font-display text-lg font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `当前角色（${persona.code} · ${persona.roleZh}）无权查看返利、净价与经销配额`
                  : `Rebates, Net Pricing & Quota Details Are Restricted for ${persona.code} (${persona.roleEn})`}
              </h1>
              <p className="text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '依据最小权限原则（NO PRICING），年度返利计提、经销采购净额与配额台账仅对授权渠道、财务与经销高管角色开放。'
                  : 'Under least-privilege access (NO PRICING), rebate accruals, net purchase volumes, and quota ledgers are restricted to authorized channel, finance, and dealer executive roles.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Link to={persona.defaultRoute}>
                  <Button size="sm" variant="secondary">
                    {backLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const isSimulating = hasSimulatedInvoice || hasSimulatedReturnClawback || hasSimulatedUnitShortfall;
  const displayedNetYtdCad =
    !isSimulating && typeof liveSummary?.netYtdCad === 'number'
      ? liveSummary.netYtdCad
      : netYtdCad;
  const displayedRebateEarnedCad =
    !isSimulating && typeof liveSummary?.accruedRebateCad === 'number'
      ? liveSummary.accruedRebateCad
      : rebateEarnedCad;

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
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-muted">
            <span>
              {DEALER_CONTEXT.dealerName} · {liveSummary?.agreementNo ?? DEALER_CONTEXT.agreementId} · {t.rebates.subtitleSuffix}
            </span>
            {liveSummary && (
              <span
                data-testid="rebates-live-summary-badge"
                className="inline-flex items-center gap-1 rounded-[4px] border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-300"
              >
                {`PG16 LIVE · ${liveSummary.ledgerCount ?? 0} ${isZh ? '条台账' : 'rows'}${liveSummary.activeTier ? ` · ${liveSummary.activeTier}` : ''}${serverEvalRebateCad !== null ? ` · ${formatCad(serverEvalRebateCad)}` : ''}`}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-[6px] border border-hairline bg-paper p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
            <button
              type="button"
              onClick={() => {
                setCalcMode('INCREMENTAL');
                evaluateRebateOnServer({ calcMode: 'INCREMENTAL' });
              }}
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
              onClick={() => {
                setCalcMode('CLIFF_RETROACTIVE');
                evaluateRebateOnServer({ calcMode: 'CLIFF_RETROACTIVE' });
              }}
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
            onClick={() => {
              toggleSimulatedInvoice();
              evaluateRebateOnServer();
            }}
            data-testid="toggle-sim-invoice-btn"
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

          <Button
            variant={hasSimulatedUnitShortfall ? 'amber' : 'secondary'}
            size="md"
            onClick={() => {
              toggleSimulatedUnitShortfall();
              evaluateRebateOnServer();
            }}
            data-testid="toggle-unit-shortfall-btn"
          >
            <AlertTriangle className="h-4 w-4" />
            {hasSimulatedUnitShortfall
              ? isZh ? '撤销达额缺台模拟' : 'Reset Units Shortfall'
              : isZh ? '模拟达额缺台 (18<20台)' : 'Sim Spend Met / Units Short'}
          </Button>

          <Button
            variant={hasSimulatedReturnClawback ? 'secondary' : 'danger'}
            size="md"
            onClick={() => {
              toggleSimulatedReturnClawback();
              evaluateRebateOnServer();
            }}
            data-testid="toggle-return-clawback-btn"
          >
            <AlertTriangle className="h-4 w-4" />
            {hasSimulatedReturnClawback
              ? isZh ? '撤销 -$450K 退货冲销' : 'Reset -$450K Return'
              : isZh ? '模拟 -$450K 退货降档' : 'Sim -$450K Clawback'}
          </Button>
        </div>
      </header>

      {(persona.id === 'p7' || persona.id === 'p12' || persona.id === 'p3') && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/35 bg-amber-tint/70 px-4 py-2.5 text-xs text-ink"
          data-testid="rebates-role-scope-banner"
        >
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-signal" />
            {persona.id === 'p3'
              ? isZh
                ? '当前为财务结算与对账经理（P3）返利预提审计视图：用于核对 FY26 返利计提基数、退货冲销 DEBIT_MEMO 与 ERP Outbox 入账口径。'
                : 'Viewing as OEM Finance Controller (P3): audit FY26 rebate accrual base, return DEBIT_MEMO clawbacks, and ERP Outbox posting alignment.'
              : isZh
                ? `当前为${persona.roleZh}（${persona.code}）经销商本组织 RLS 只读沙盒：仅可见 经销商A 签约条款与自有采购台账，可进行补单/退货试算，无权修改协议规则或签发贷项单。`
                : `Viewing as ${persona.roleEn} (${persona.code}) — Dealer-Scoped RLS Sandbox: restricted to Dealer A contractual terms & own purchase ledger; simulation only, rule edits & Credit Memo issuance locked.`}
          </span>
          <Badge tone="amber">
            {persona.id === 'p3' ? 'FINANCE AUDIT' : 'DEALER RLS · READ-ONLY'}
          </Badge>
        </div>
      )}

      {complianceHolds && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-4 py-2.5 text-xs',
            complianceHolds.wcbHoldActive || complianceHolds.arCreditHoldActive
              ? 'border-crimson/40 bg-crimson-bg/70 text-crimson'
              : complianceHolds.activeForceMajeureCode
                ? 'border-amber-signal/40 bg-amber-tint/70 text-ink dark:text-zinc-100'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
          )}
          data-testid="rebates-compliance-holds-banner"
        >
          <span className="flex items-center gap-2 font-medium">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {isZh
              ? `PG16 实时合规门禁（DLR-001）：WCB ${complianceHolds.wcbHoldActive ? '已冻结（理赔与外包拦截）' : '正常'} · AR 信用冻结 ${complianceHolds.arCreditHoldActive ? '生效（整机发运拦截）' : '正常'}${complianceHolds.activeForceMajeureCode ? ` · 不可抗力 ${complianceHolds.activeForceMajeureCode}（质保窗口 60 天）` : ''}`
              : `PG16 Live Compliance Holds (DLR-001): WCB ${complianceHolds.wcbHoldActive ? 'HOLD (Payout & Dispatch Blocked)' : 'CLEAR'} · AR Credit ${complianceHolds.arCreditHoldActive ? 'HOLD (Whole-Goods Blocked)' : 'CLEAR'}${complianceHolds.activeForceMajeureCode ? ` · Force Majeure ${complianceHolds.activeForceMajeureCode} (60d Warranty Window)` : ''}`}
          </span>
          <Badge
            tone={
              complianceHolds.wcbHoldActive || complianceHolds.arCreditHoldActive
                ? 'crimson'
                : complianceHolds.activeForceMajeureCode
                  ? 'amber'
                  : 'moss'
            }
          >
            {complianceHolds.wcbHoldActive || complianceHolds.arCreditHoldActive
              ? 'COMPLIANCE HOLD ACTIVE'
              : complianceHolds.activeForceMajeureCode
                ? `FM ${complianceHolds.activeForceMajeureCode}`
                : 'COMPLIANCE CLEAR'}
          </Badge>
        </div>
      )}

      {hasSimulatedReturnClawback && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg/80 px-4 py-3 text-xs text-crimson"
          data-testid="return-clawback-alert"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {isZh
              ? `退货红字冲销告警（CR-2026-0991）：净采购额跌回 ${formatCad(netYtdCad)}，返利档位自动回退至 ${activeTier.nameZh}（${activeTier.badge}），系统将向 P3 账本追加反向 DEBIT_MEMO 冲回已预提返利。`
              : `Return Clawback Alert (CR-2026-0991): Net YTD dropped to ${formatCad(netYtdCad)}, tier downgraded to ${activeTier.name} (${activeTier.badge}); counter DEBIT_MEMO queued to Finance (P3).`}
          </span>
          <Badge tone="crimson">DEBIT_MEMO CLAWBACK</Badge>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                {t.rebates.netYtdLabel}
              </span>
              <div className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-ink sm:text-4xl dark:text-zinc-100">
                {formatCad(displayedNetYtdCad)}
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
            ) : nextTierUnitsDelta > 0 ? (
              <span className="flex items-center gap-1.5 text-amber-signal">
                <TrendingUp className="h-4 w-4" />
                {isZh
                  ? `金额已达标，仍需补齐 ${nextTierUnitsDelta} 台整机解锁下一档`
                  : `Spend threshold met — ${nextTierUnitsDelta} more unit(s) needed to unlock next tier`}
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
                  {formatCad(displayedRebateEarnedCad)}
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
              onClick={() => {
                toggleSimulatedPartsRestock();
                evaluateRebateOnServer();
              }}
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
                onClick={() => {
                  setQuotaPacingMode('SPRING_BREAKUP');
                  evaluateRebateOnServer({ quotaPacingMode: 'SPRING_BREAKUP' });
                }}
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
                onClick={() => {
                  setQuotaPacingMode('LINEAR');
                  evaluateRebateOnServer({ quotaPacingMode: 'LINEAR' });
                }}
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

      {/* Round 6 / V6.0: House Account Carve-out (Locked in Master Distributor mode, active in Direct OEM mode) */}
      <Card className="p-5" data-testid="house-account-card">
        {maskingPolicy.disableHouseAccountCarveout ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-signal" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                    {isZh
                      ? '原厂直采大客户开关（House Account Carve-out）· 总代模式已锁定禁用'
                      : 'House Account Carve-out · Locked in Master Distributor Mode'}
                  </h2>
                  <Badge tone="amber">AGENCY ISOLATION LOCK</Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-muted">
                  {isZh
                    ? `当前租户「${tenant.nameZh}」为总代模式（MASTER_DISTRIBUTOR），已强制关闭原厂直采大客户通道，防止上游工厂绕过总代直接触达终端大客户X与下游渠道。若需演示原厂直营模式下的大客户直采折算，可一键切换至「示范原厂（直营）」租户。`
                    : `Tenant "${tenant.nameEn}" is in MASTER_DISTRIBUTOR mode. Direct OEM House Account Carve-out is locked to protect channel ownership. Switch to "Demo OEM (Direct)" tenant to preview direct-sale carve-out rules.`}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setTenantId('oem_direct')}
              className="shrink-0"
              data-testid="switch-to-oem-direct-btn"
            >
              {isZh ? '切换至示范原厂（直营）演示' : 'Switch to Direct OEM Tenant'}
            </Button>
          </div>
        ) : (
        <>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-amber-signal" />
            <div>
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? '大客户直采折算演练（House Account Carve-out）'
                  : 'House Account Carve-out Simulator'}
              </h2>
              <p className="font-mono text-[10px] text-slate-muted">
                {isZh ? '终端大客户X 直采' : 'Key Account X direct purchase'} {formatCad(houseAccountAmountCad)} · exclusivity_quota × tier_programs[0]
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-slate-muted">
              {hasSimulatedHouseAccount
                ? isZh ? '演练已开启' : 'SIM ACTIVE'
                : isZh ? '演练未开启' : 'SIM OFF'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={hasSimulatedHouseAccount}
              onClick={() => {
                toggleSimulatedHouseAccount();
                evaluateRebateOnServer();
              }}
              data-testid="toggle-house-account-btn"
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal',
                hasSimulatedHouseAccount ? 'bg-amber-signal' : 'bg-zinc-300 dark:bg-zinc-700',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-spring',
                  hasSimulatedHouseAccount ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </button>
          </div>
        </div>

        {hasSimulatedHouseAccount ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div
              className="space-y-1.5 rounded-[8px] border border-moss/35 bg-moss-bg/40 p-3.5"
              data-testid="house-account-quota-credit"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '① 年度独家配额折算' : '① Exclusivity Quota Credit'}
                </span>
                <Badge tone="moss">
                  +{houseAccountAttainmentCreditPct}% CREDIT
                </Badge>
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-moss">
                +{formatCad(houseAccountAttainmentCreditCad)}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-muted">
                {isZh
                  ? `house_account_attainment_credit_pct = ${houseAccountAttainmentCreditPct}% × ${formatCad(houseAccountAmountCad)}，仅折算计入年度独家配额达成率。`
                  : `house_account_attainment_credit_pct = ${houseAccountAttainmentCreditPct}% × ${formatCad(houseAccountAmountCad)} credited solely to annual exclusivity quota attainment.`}
              </p>
              <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {isZh ? '达成率' : 'Attainment'}: {quotaPctBeforeHouseAccount.toFixed(1)}% →{' '}
                <strong className="text-moss" data-testid="house-account-quota-after">
                  {quotaPct.toFixed(1)}%
                </strong>
              </div>
            </div>

            <div
              className="space-y-1.5 rounded-[8px] border border-crimson/30 bg-crimson-bg/25 p-3.5"
              data-testid="house-account-rebate-exclusion"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '② 阶梯返利基数排除' : '② Rebate Base Exclusion'}
                </span>
                <Badge tone={houseAccountExcludedFromRebate ? 'crimson' : 'amber'}>
                  {houseAccountExcludedFromRebate ? 'EXCLUDED' : 'CHECK RULE'}
                </Badge>
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-ink dark:text-zinc-100">
                {formatCad(netYtdCad)}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-muted">
                {isZh
                  ? 'exclude_house_accounts_from_rebate = true：直采金额严格排除出阶梯返利基数，不触发返利跳档。'
                  : 'exclude_house_accounts_from_rebate = true: direct-sale volume is excluded from tier rebate base; no tier jump.'}
              </p>
              <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {isZh
                  ? `档位保持 ${activeTier.nameZh} (${activeTier.badge}) · 返利仍为 ${formatCad(rebateEarnedCad)}`
                  : `Tier stays ${activeTier.name} (${activeTier.badge}) · rebate stays ${formatCad(rebateEarnedCad)}`}
              </div>
              <p className="font-mono text-[10px] text-amber-signal">
                {isZh
                  ? `若误计入基数将虚增至 ${formatCadCompact(netYtdCad + houseAccountAmountCad)} 并误触发第 3 档 6.0%；协议排除后距下一档仍差 ${formatCadCompact(nextTierDeltaCad)}。`
                  : `If mistakenly included → ${formatCadCompact(netYtdCad + houseAccountAmountCad)} and false Tier 3 (6.0%); exclusion keeps gap at ${formatCadCompact(nextTierDeltaCad)}.`}
              </p>
            </div>

            <div
              className="space-y-1.5 rounded-[8px] border border-amber-signal/35 bg-amber-tint/40 p-3.5"
              data-testid="house-account-commission"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '③ 区域售后支持分佣' : '③ Regional Service Commission'}
                </span>
                <Badge tone="amber">AUTO-ACCRUED</Badge>
              </div>
              <div className="font-mono text-xl font-semibold tabular-nums text-amber-signal">
                +{formatCad(houseAccountCommissionCad)}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-muted">
                {isZh
                  ? `house_account_commission_pct = ${houseAccountCommissionPct.toFixed(1)}% × ${formatCad(houseAccountAmountCad)}，自动计提区域售后支持分佣。`
                  : `house_account_commission_pct = ${houseAccountCommissionPct.toFixed(1)}% × ${formatCad(houseAccountAmountCad)} auto-accrued as regional aftersales support commission.`}
              </p>
              <div className="flex items-center gap-1.5 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                <Handshake className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                <span>{isZh ? '终端大客户X · 直采结算' : 'Key Account X · House Account Settlement'}</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-slate-muted">
            {isZh
              ? `开启后模拟 终端大客户X 直采 ${formatCad(houseAccountAmountCad)}，实时演示三大协议口径：${houseAccountAttainmentCreditPct}% 配额折算、返利基数严格排除、${houseAccountCommissionPct.toFixed(1)}% 区域售后分佣。`
              : `Toggle on to simulate a ${formatCad(houseAccountAmountCad)} Key Account X direct purchase and inspect three contractual treatments: ${houseAccountAttainmentCreditPct}% quota credit, strict rebate-base exclusion, and ${houseAccountCommissionPct.toFixed(1)}% regional service commission.`}
          </p>
        )}
          </>
        )}
      </Card>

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
              <span className="tabular-nums text-moss">{formatCadWhole(38500)} · {isZh ? '计入返利' : 'ELIGIBLE'}</span>
            </div>
            <div className="flex items-center justify-between rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
              <span className="font-semibold text-ink dark:text-zinc-100">BF-4LTHB7P</span>
              <span className="tabular-nums text-moss">{formatCadWhole(29800)} · {isZh ? '计入返利' : 'ELIGIBLE'}</span>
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
    ...SAMPLE_AGREEMENT_RULE,
    discount_policy: {
      ...SAMPLE_AGREEMENT_RULE.discount_policy,
      tier_programs: SAMPLE_AGREEMENT_RULE.discount_policy.tier_programs.map((program) =>
        program.program_code === 'WHOLEGOODS_FY26'
          ? { ...program, tier_calc_method: calcMode }
          : program,
      ),
    },
    exclusivity_quota: {
      ...SAMPLE_AGREEMENT_RULE.exclusivity_quota,
      quarterly_weight_pct:
        quotaPacingMode === 'SPRING_BREAKUP'
          ? SAMPLE_AGREEMENT_RULE.exclusivity_quota.quarterly_weight_pct
          : [25, 25, 25, 25],
    },
  },
  null,
  2,
)}
          </pre>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-ink dark:text-zinc-100">
              {t.rebates.ledgerTitle}
            </h2>
            {postedLedgerNo && (
              <Badge tone="moss" data-testid="rebates-ledger-posted-badge">
                {isZh ? `PG16 已落库 · ${postedLedgerNo}` : `PG16 POSTED · ${postedLedgerNo}`}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="primary"
              disabled={postingLedger}
              onClick={() => void handlePostLiveLedgerEntry()}
              data-testid="rebates-post-ledger-btn"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {postingLedger
                ? isZh ? '过账中…' : 'Posting…'
                : isZh ? '过账补单至 PG16 台账 (+$85k)' : 'Post Order to PG16 Ledger (+$85k)'}
            </Button>
            <span className="font-mono text-[11px] text-slate-muted">
              {ledgerEntries.length + (liveSummary?.ledger?.filter((r) => r.invoiceNo.startsWith('INV-2026-PG')).length ?? 0)} {t.rebates.postedEventsSuffix}
            </span>
          </div>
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
              {(liveSummary?.ledger ?? [])
                .filter((r) => r.invoiceNo.startsWith('INV-2026-PG'))
                .map((row) => (
                  <tr key={row.invoiceNo} className="bg-emerald-500/5">
                    <td className="whitespace-nowrap px-5 py-3 font-mono tabular-nums text-slate-muted">
                      {row.postingDate}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono font-medium tabular-nums text-ink dark:text-zinc-100">
                      {row.invoiceNo}
                    </td>
                    <td className="px-5 py-3 text-ink dark:text-zinc-200">
                      {isZh ? row.descriptionZh : row.descriptionEn}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-mono tabular-nums text-slate-muted">
                      +1
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                      {row.amountCad !== undefined ? formatCad(row.amountCad) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Badge tone="moss">
                        {isZh ? 'PG16 已过账' : 'PG16 POSTED'}
                      </Badge>
                    </td>
                  </tr>
                ))}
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
