import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldEvidencePanel } from '@/components/warranty/FieldEvidencePanel';
import { AdjudicationVerdictPanel } from '@/components/warranty/AdjudicationVerdictPanel';
import { EvidenceLightbox } from '@/components/warranty/EvidenceLightbox';
import { useWarrantyAdjudication } from '@/hooks/useWarrantyAdjudication';
import { DEALER_CONTEXT } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';

export interface WarrantyWorkbenchPageProps {
  readonly className?: string;
}

export const WarrantyWorkbenchPage: React.FC<WarrantyWorkbenchPageProps> = ({
  className,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';
  const isReadOnlyRole = !persona.canApproveOverride;
  const backLabel =
    persona.id === 'p1'
      ? t.warranty.backToHome
      : isZh
        ? `返回 ${persona.roleZh}工作台`
        : `Back to ${persona.roleEn}`;
  const {
    scenarioId,
    scenario,
    selectScenario,
    coldWeatherOverride,
    toggleColdWeatherOverride,
    settledScenarios,
    settleCurrentScenario,
    appealedScenarios,
    submitAppealCurrentScenario,
    lightboxPhoto,
    openLightbox,
    closeLightbox,
  } = useWarrantyAdjudication();
  const [batchSettled, setBatchSettled] = React.useState(false);
  const canBatchApprove = Boolean(persona.canApproveOverride && persona.canSeePricing);
  const eligibleCount = batchSettled ? 0 : 1;
  const slaQueue = [
    {
      claim: '#WC-2026-0891',
      asset: 'G100-T4F',
      scenarioId: 'starter' as const,
      statusCode: 'PENDING_HUMAN_REVIEW',
      statusZh: '待人工复核',
      statusEn: 'Pending Human Review',
      slaZh: 'SLA 剩余 14 小时',
      slaEn: 'SLA 14h left',
      eligible: false,
      tone: 'amber' as const,
    },
    {
      claim: '#WC-2026-0912',
      asset: 'BF-4LTHB7P',
      scenarioId: 'lighttower_3d' as const,
      statusCode: 'SLA_48H_BREACH_WARNING',
      statusZh: 'SLA 48h 超期预警',
      statusEn: 'SLA 48H BREACH WARNING',
      slaZh: 'SLA 48h 预警',
      slaEn: 'SLA 48H BREACH WARNING',
      eligible: false,
      tone: 'crimson' as const,
    },
    {
      claim: '#WC-2026-0920',
      asset: 'LH-750K',
      scenarioId: 'heater_l0' as const,
      statusCode: batchSettled ? 'BATCH_SETTLED' : 'AUTO_APPROVE_ELIGIBLE',
      statusZh: batchSettled ? '批量已核准' : '低风险可自动核准',
      statusEn: batchSettled ? 'Batch Settled' : 'Auto-Approve Eligible',
      slaZh: '低风险自动核准',
      slaEn: 'AUTO_APPROVE_ELIGIBLE',
      eligible: true,
      tone: 'moss' as const,
    },
  ];

  return (
    <div className={className ?? 'space-y-6'}>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to={persona.defaultRoute}
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-muted hover:text-ink dark:hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl dark:text-zinc-100">
            {t.warranty.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-muted">
            {DEALER_CONTEXT.dealerName} ·{' '}
            {isZh ? scenario.assetModelZh : scenario.assetModelEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={scenario.has3DModel ? 'amber' : 'neutral'}>
            {scenario.claimNumber} · {scenario.maturityLevel}
          </Badge>
          <Badge tone="neutral">{DEALER_CONTEXT.agreementId}</Badge>
          <Badge tone="moss">{t.warranty.dualClockVerified}</Badge>
        </div>
      </header>

      {persona.id === 'p10' && (
        <div
          className="flex items-center gap-2.5 rounded-[8px] border border-moss/35 bg-moss-bg/60 px-4 py-2.5 text-xs text-ink"
          data-testid="p10-director-warranty-banner"
        >
          <Eye className="h-4 w-4 shrink-0 text-moss" />
          <span>
            {isZh
              ? '当前为质保与渠道总监（P10）二线四眼复核视角：具备超 $250 CAD 例外特批（如 EX_EMERGENCY_NO_PREAUTH）联合终审权，数据库强约束 second_approved_by_user_login_id ≠ P1。'
              : 'Viewing as Warranty Director (P10 · Four-Eyes Co-Sign): authorized to co-sign > $250 CAD exceptions (e.g. EX_EMERGENCY_NO_PREAUTH), enforced by DB constraint second_approved_by_user_login_id ≠ P1.'}
          </span>
        </div>
      )}

      {isReadOnlyRole && (
        <div className="flex items-center gap-2.5 rounded-[8px] border border-amber-signal/35 bg-amber-tint px-4 py-2.5 text-xs text-ink">
          <Eye className="h-4 w-4 shrink-0 text-amber-signal" />
          <span>
            {persona.id === 'p11'
              ? isZh
                ? '当前为仓库 / RMA 质检员（P11）只读联查视图：可核对返厂配件与工单依据，无权修改赔付金额或签发贷项单。'
                : 'Viewing as RMA Core Inspector (P11): inspect linked part lines and claim evidence. Payout overrides and Credit Memo issuance are locked.'
              : isZh
                ? '当前为经销商服务经理（P5）协作视图：可核对规则依据与 SRT 核定明细，支持对自动拒赔单发起申诉并补传 500h 保养日志；最终签发贷项单与人工覆写由主机厂 P1 审批。'
                : 'Viewing as Dealer Service Manager (P5): inspect rule citations, file appeals with supplemental 500h PM logs on rejected claims; final Credit Memo issuance & overrides require OEM P1 sign-off.'}
          </span>
        </div>
      )}

      {(persona.id === 'p1' || persona.id === 'p10') && (
        <section
          className="mb-5 space-y-3 rounded-[8px] border border-hairline bg-paper p-4"
          data-testid="p1-sla-workqueue-bar"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh ? '多理赔 SLA 工作队列' : 'Multi-Claim SLA Workqueue'}
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-muted">
                {isZh
                  ? '点击工单切换当前理赔工作台；低风险可自动核准项支持批量处理。'
                  : 'Click a claim to switch the active workbench; low-risk eligible items support batch auto-approve.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={eligibleCount > 0 ? 'moss' : 'neutral'}>
                {eligibleCount} {isZh ? '可自动核准' : 'eligible'}
              </Badge>
              <Button
                size="sm"
                variant={batchSettled ? 'secondary' : 'primary'}
                disabled={!canBatchApprove || batchSettled || eligibleCount === 0}
                onClick={() => setBatchSettled(true)}
                data-testid="p1-batch-auto-approve-btn"
              >
                {batchSettled
                  ? isZh ? '批量自动核准完成' : 'Batch Auto-Approve Done'
                  : canBatchApprove
                    ? isZh
                      ? `批量自动核准低风险工单 (${eligibleCount} -> ${Math.max(0, eligibleCount - 1)})`
                      : `Batch Auto-Approve Eligible (${eligibleCount} -> ${Math.max(0, eligibleCount - 1)})`
                    : isZh ? '只读视图 · 无批处理权限' : 'Read-Only · No Batch Approve'}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {slaQueue.map((item) => {
              const active = scenarioId === item.scenarioId;
              return (
                <button
                  key={item.claim}
                  type="button"
                  onClick={() => selectScenario(item.scenarioId)}
                  className={`rounded-[7px] border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-rail bg-well/60 dark:border-zinc-300'
                      : 'border-hairline bg-canvas hover:border-amber-signal/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-ink">{item.claim}</span>
                    <Badge tone={item.tone}>{item.statusCode}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-muted">
                    <span>{item.asset}</span>
                    <span className={item.tone === 'crimson' ? 'font-semibold text-crimson' : ''}>
                      {isZh ? item.slaZh : item.slaEn}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-ink">
                    {isZh ? item.statusZh : item.statusEn}
                  </div>
                </button>
              );
            })}
          </div>
          {batchSettled && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-moss/35 bg-moss-bg/55 px-3 py-2 text-[11px] text-moss"
              data-testid="p1-batch-approve-result"
            >
              <span className="font-semibold">
                {isZh
                  ? 'BATCH_SETTLED · #WC-2026-0920 已批量自动核准 · append-only 审计已写入'
                  : 'BATCH_SETTLED · #WC-2026-0920 batch auto-approved · append-only audit appended'}
              </span>
              <Badge tone="moss">0 {isZh ? '可自动核准' : 'eligible'}</Badge>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FieldEvidencePanel
            scenario={scenario}
            onSelectScenario={selectScenario}
            onOpenLightbox={openLightbox}
          />
        </div>
        <div className="lg:col-span-5">
          <AdjudicationVerdictPanel
            scenario={scenario}
            coldWeatherOverride={coldWeatherOverride}
            onToggleOverride={toggleColdWeatherOverride}
            isSettled={Boolean(settledScenarios[scenario.id])}
            onSettle={settleCurrentScenario}
            isAppealed={Boolean(appealedScenarios[scenario.id])}
            onSubmitAppeal={submitAppealCurrentScenario}
            canApproveOverride={persona.canApproveOverride}
            canSeePricing={persona.canSeePricing}
          />
        </div>
      </div>

      <EvidenceLightbox photo={lightboxPhoto} onClose={closeLightbox} />
    </div>
  );
};
