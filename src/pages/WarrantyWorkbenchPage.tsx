import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, Radio, Lock, EyeOff, Send, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldEvidencePanel } from '@/components/warranty/FieldEvidencePanel';
import { AdjudicationVerdictPanel } from '@/components/warranty/AdjudicationVerdictPanel';
import { EvidenceLightbox } from '@/components/warranty/EvidenceLightbox';
import { useWarrantyAdjudication } from '@/hooks/useWarrantyAdjudication';
import { DEALER_CONTEXT } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { fieldtwinApi } from '@/api/fieldtwinApi';

export interface WarrantyWorkbenchPageProps {
  readonly className?: string;
}

export const WarrantyWorkbenchPage: React.FC<WarrantyWorkbenchPageProps> = ({
  className,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const { tenant, modules, maskingPolicy } = useTenantModule();
  const isZh = locale === 'zh';
  const isReadOnlyRole = !persona.canApproveOverride;
  const [photoRedacted, setPhotoRedacted] = React.useState(true);
  const [proxySubmitted, setProxySubmitted] = React.useState(false);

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
  const [liveClaimsByNumber, setLiveClaimsByNumber] = React.useState<
    Readonly<Record<string, { readonly status?: string; readonly approvedPayoutCad?: number }>>
  >({});
  const [liveClaimLinesCount, setLiveClaimLinesCount] = React.useState<number | null>(null);
  const [liveClaimVersion, setLiveClaimVersion] = React.useState<number | null>(null);
  const [liveMediaVerified, setLiveMediaVerified] = React.useState(false);
  const [liveRuleVerdict, setLiveRuleVerdict] = React.useState<string | null>(null);

  const refreshLiveClaims = React.useCallback(async () => {
    const res = await fieldtwinApi.listWarrantyClaims({ tenantId: tenant.id, personaId: persona.id });
    if (!res.ok || !res.data) return;
    const rawClaims = Array.isArray(res.data)
      ? (res.data as ReadonlyArray<Record<string, unknown>>)
      : Array.isArray((res.data as { claims?: unknown }).claims)
        ? ((res.data as { claims: ReadonlyArray<Record<string, unknown>> }).claims)
        : [];
    const mapped: Record<string, { readonly status?: string; readonly approvedPayoutCad?: number }> = {};
    for (const raw of rawClaims) {
      const num = typeof raw.claimNo === 'string' ? raw.claimNo : typeof raw.claimNumber === 'string' ? raw.claimNumber : '';
      if (!num) continue;
      const key = num.startsWith('#') ? num : `#${num}`;
      const amt = typeof raw.approvedAmountCad === 'number' ? raw.approvedAmountCad : typeof raw.approvedPayoutCad === 'number' ? raw.approvedPayoutCad : undefined;
      mapped[key] = {
        status: typeof raw.status === 'string' ? raw.status : undefined,
        approvedPayoutCad: amt,
      };
    }
    setLiveClaimsByNumber(mapped);
  }, [tenant.id, persona.id]);

  // Hydrate persisted PostgreSQL 16 warranty state on mount / F5 reload
  React.useEffect(() => {
    let active = true;
    void refreshLiveClaims();
    void fieldtwinApi.listClaimLineItems('WC-2026-0891', { tenantId: tenant.id, personaId: persona.id }).then((res) => {
      const lines = res.data?.lines;
      if (active && res.ok && Array.isArray(lines)) setLiveClaimLinesCount(lines.length);
    });
    void fieldtwinApi.getClaimVersion('WC-2026-0891', { tenantId: tenant.id, personaId: persona.id }).then((res) => {
      const v = res.data?.rowVersion;
      if (active && res.ok && typeof v === 'number') setLiveClaimVersion(v);
    });
    void fieldtwinApi.getMediaResource('DR-PHOTO-0891', { tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (active && res.ok && res.data) setLiveMediaVerified(true);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data?.warranty) return;
      if (res.data.warranty.batchApproved) setBatchSettled(true);
      if (res.data.warranty.proxySubmitted) setProxySubmitted(true);
    });
    return () => {
      active = false;
    };
  }, [tenant.id, persona.id]);

  const canBatchApprove = Boolean(persona.canApproveOverride && persona.canSeePricing);
  const eligibleCount = batchSettled ? 0 : 1;
  const liveClaimCount = Object.keys(liveClaimsByNumber).length;
  const slaQueue = [
    {
      claim: '#WC-2026-0891',
      asset: 'G100-T4F',
      scenarioId: 'starter' as const,
      statusCode: liveClaimsByNumber['#WC-2026-0891']?.status ?? 'PENDING_HUMAN_REVIEW',
      statusZh: liveClaimsByNumber['#WC-2026-0891']?.status === 'SETTLED' ? '已核定结案 (PG16)' : '待人工复核',
      statusEn: liveClaimsByNumber['#WC-2026-0891']?.status === 'SETTLED' ? 'Settled (PG16)' : 'Pending Human Review',
      slaZh: 'SLA 剩余 14 小时',
      slaEn: 'SLA 14h left',
      eligible: false,
      tone: 'amber' as const,
    },
    {
      claim: '#WC-2026-0912',
      asset: 'BF-4LTHB7P',
      scenarioId: 'lighttower_3d' as const,
      statusCode: liveClaimsByNumber['#WC-2026-0912']?.status ?? 'SLA_48H_BREACH_WARNING',
      statusZh: liveClaimsByNumber['#WC-2026-0912']?.status === 'SETTLED' ? '已核定结案 (PG16)' : 'SLA 48h 超期预警',
      statusEn: liveClaimsByNumber['#WC-2026-0912']?.status === 'SETTLED' ? 'Settled (PG16)' : 'SLA 48H BREACH WARNING',
      slaZh: 'SLA 48h 预警',
      slaEn: 'SLA 48H BREACH WARNING',
      eligible: false,
      tone: 'crimson' as const,
    },
    {
      claim: '#WC-2026-0920',
      asset: 'LH-750K',
      scenarioId: 'heater_l0' as const,
      statusCode: batchSettled ? 'BATCH_SETTLED' : (liveClaimsByNumber['#WC-2026-0920']?.status ?? 'AUTO_APPROVE_ELIGIBLE'),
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
            {isZh ? '经销商A（设备租赁 · DLR-001）' : 'Dealer A (Equipment Rentals · DLR-001)'} ·{' '}
            {isZh ? scenario.assetModelZh : scenario.assetModelEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(liveClaimLinesCount !== null || liveClaimVersion !== null || liveMediaVerified) && (
            <span
              data-testid="warranty-live-lines-version-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {isZh
                ? `PG16 LIVE · ${liveClaimLinesCount ?? 0} 行${liveClaimVersion !== null ? ` · v${liveClaimVersion}` : ''}${liveMediaVerified ? ' · 证据已验' : ''}`
                : `PG16 LIVE · ${liveClaimLinesCount ?? 0} Lines${liveClaimVersion !== null ? ` · v${liveClaimVersion}` : ''}${liveMediaVerified ? ' · Media OK' : ''}`}
            </span>
          )}
          {liveRuleVerdict && (
            <Badge tone="moss" data-testid="warranty-live-rule-verdict">
              {`PG16 RULE · ${liveRuleVerdict}`}
            </Badge>
          )}
          <Badge tone={scenario.has3DModel ? 'amber' : 'neutral'}>
            {scenario.claimNumber} · {scenario.maturityLevel}
          </Badge>
          <Badge tone="neutral">{DEALER_CONTEXT.agreementId}</Badge>
          <Badge tone="moss">
            <Radio className="h-3 w-3" />
            {modules.requiresGpsHours
              ? isZh
                ? 'GPS 实时小时表直连 (1,842.4 HRS)'
                : 'GPS Live Hours (1,842.4 HRS)'
              : isZh
                ? '无电品类 · 日历/里程质保'
                : 'Non-Powered · Calendar Warranty'}
          </Badge>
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
                ? '当前为经销商服务经理（P5）协作视图：可核对规则依据与 SRT 核定明细，支持对自动拒赔单发起申诉并补传 500h 保养日志；最终签发贷项单与人工覆写由当前租户服务台 P1 审批。'
                : 'Viewing as Dealer Service Manager (P5): inspect rule citations, file appeals with supplemental 500h PM logs on rejected claims; final Credit Memo issuance & overrides require P1 sign-off.'}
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
              {liveClaimCount > 0 && (
                <Badge tone="neutral">{`PG16 · ${liveClaimCount}`}</Badge>
              )}
              <Badge tone={eligibleCount > 0 ? 'moss' : 'neutral'}>
                {eligibleCount} {isZh ? '可自动核准' : 'eligible'}
              </Badge>
              <Button
                size="sm"
                variant={batchSettled ? 'secondary' : 'primary'}
                disabled={!canBatchApprove || batchSettled || eligibleCount === 0}
                onClick={() => {
                  void fieldtwinApi
                    .batchAutoApproveClaims({
                      tenantId: tenant.id,
                      personaId: persona.id,
                    })
                    .then((res) => {
                      if (res.ok) {
                        setBatchSettled(true);
                        void refreshLiveClaims();
                      }
                    });
                }}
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
          {Object.entries(liveClaimsByNumber).filter(([k]) => !['#WC-2026-0891', '#WC-2026-0912', '#WC-2026-0920'].includes(k)).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1" data-testid="p1-extra-live-claims">
              <span className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? 'PG16 新增实盘理赔：' : 'PG16 Live Claims:'}
              </span>
              {Object.entries(liveClaimsByNumber)
                .filter(([k]) => !['#WC-2026-0891', '#WC-2026-0912', '#WC-2026-0920'].includes(k))
                .map(([claimKey, info]) => (
                  <Badge key={claimKey} tone="neutral">
                    {claimKey} · {info.status ?? 'DRAFT'}
                  </Badge>
                ))}
            </div>
          )}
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

      {/* V6.0 Double-Blind Agency Proxy Claim & Photo Redaction Panel */}
      {(persona.id === 'p1' || persona.id === 'p10') && tenant.businessMode === 'MASTER_DISTRIBUTOR' && (
        <section
          data-testid="warranty-agency-proxy-panel"
          className="rounded-[8px] border border-amber-signal/40 bg-amber-signal/5 p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="amber">
                  <Lock className="h-3 w-3" />
                  {isZh
                    ? `总代双盲代理转报 · 申报主体：${tenant.nameZh}`
                    : `Master Distributor Proxy Filing · Principal: ${tenant.nameEn}`}
                </Badge>
                <Badge tone="neutral">
                  {isZh ? '下游脱敏：经销商A → DLR-001 · 工地-14B → SITE-014B' : 'Masked: Dealer A → DLR-001 · Site-14B → SITE-014B'}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-slate-muted">
                {isZh
                  ? `以「${tenant.nameZh}」名义向上游原厂A/原厂B 转报质保理赔；发送前自动对现场照片打码（遮盖经销商车贴/工地标识）并剥离 GPS EXIF 经纬度，仅透传小时数与故障码。`
                  : `Proxy-submit claim to OEM Factory A/B in "${tenant.nameEn}"'s name. Blurs dealer logos/site plates and strips GPS EXIF before upstream transmission; hours & DTC only.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={photoRedacted ? 'secondary' : 'primary'}
                data-testid="warranty-toggle-redaction-btn"
                onClick={() => {
                  const next = !photoRedacted;
                  if (next) {
                    void fieldtwinApi
                      .redactMediaResource(
                        'DR-PHOTO-0891',
                        '{"regions":[{"type":"LOGO","x":12,"y":18}]}',
                        { tenantId: tenant.id, personaId: persona.id },
                      )
                      .then((res) => {
                        if (res.ok) setPhotoRedacted(true);
                      });
                  } else {
                    setPhotoRedacted(false);
                  }
                }}
              >
                <EyeOff className="h-3.5 w-3.5" />
                {photoRedacted
                  ? isZh
                    ? '当前：已打码去 EXIF（点此对比原图）'
                    : 'Preview: Redacted + EXIF Stripped'
                  : isZh
                    ? '当前：原始现场照（点此打码脱敏）'
                    : 'Preview: Original Photo (Click to Redact)'}
              </Button>
              <Button
                size="sm"
                variant="primary"
                data-testid="warranty-proxy-submit-btn"
                disabled={maskingPolicy.requirePhotoRedactionForUpstream && !photoRedacted}
                onClick={async () => {
                  const claimNo = scenario.claimNumber.replace('#', '');
                  if (photoRedacted) {
                    await fieldtwinApi.redactMediaResource(
                      'DR-PHOTO-0891',
                      '{"regions":[{"type":"LOGO","x":12,"y":18},{"type":"EXIF","strip":true}]}',
                      { tenantId: tenant.id, personaId: persona.id },
                    );
                  }
                  const proxyRes = await fieldtwinApi.submitUpstreamProxyClaim(
                    claimNo,
                    photoRedacted,
                    { tenantId: tenant.id, personaId: persona.id },
                  );
                  if (proxyRes.ok) setProxySubmitted(true);
                  if (claimNo === 'WC-2026-0891' && liveClaimVersion !== null) {
                    const noteRes = await fieldtwinApi.updateClaimNoteOptimistic(
                      claimNo,
                      'Upstream proxy submitted with EXIF_STRIPPED + LOGO_BLURRED redaction',
                      `"${liveClaimVersion}"`,
                      undefined,
                      { tenantId: tenant.id, personaId: persona.id },
                    );
                    const nextV = noteRes.data?.rowVersion;
                    if (noteRes.ok && typeof nextV === 'number') setLiveClaimVersion(nextV);
                  }
                }}
              >
                <Send className="h-3.5 w-3.5" />
                {proxySubmitted
                  ? isZh
                    ? `已以 ${tenant.nameZh} 名义转报原厂`
                    : `Proxy Filed as ${tenant.nameEn}`
                  : isZh
                    ? `以 ${tenant.nameZh} 名义脱敏转报原厂`
                    : `Proxy-Submit to OEM as ${tenant.nameEn}`}
              </Button>
            </div>
          </div>
          {!photoRedacted && maskingPolicy.requirePhotoRedactionForUpstream && (
            <div
              data-testid="warranty-redaction-blocked-alert"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson-alert/40 bg-crimson-alert/10 px-3 py-2 text-xs text-crimson-alert"
            >
              <span className="font-medium">
                {isZh
                  ? 'REDACTION_REQUIRED：当前展示未打码原图（含经销商A 车贴与 EXIF 坐标 52.2681°N, 113.8112°W），策略强制阻断转报上游原厂，请先点击「打码脱敏」。'
                  : 'REDACTION_REQUIRED: Showing unredacted original photo (Dealer A decal + EXIF 52.2681°N, 113.8112°W). Upstream proxy filing is blocked until redaction & EXIF stripping complete.'}
              </span>
              <Badge tone="crimson">HTTP 422 · BLOCKED</Badge>
            </div>
          )}
          {photoRedacted && (
            <div
              data-testid="warranty-redaction-preview-bar"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-hairline bg-white/80 px-3 py-2 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900/70"
            >
              <span className="text-ink dark:text-zinc-200">
                {isZh
                  ? 'media_redaction_records · 原图(EXIF 52.2681°N) → 打码件(EXIF_STRIPPED · 车贴/工地牌匾高斯模糊 · PG BYTEA 1.42 MiB)'
                  : 'media_redaction_records · Raw(EXIF 52.2681°N) -> Redacted(EXIF_STRIPPED · Decals/Signage Blurred · PG BYTEA 1.42 MiB)'}
              </span>
              <Badge tone="moss">EXIF_STRIPPED</Badge>
            </div>
          )}
          {proxySubmitted && (
            <div
              data-testid="warranty-proxy-submitted-banner"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-emerald-600/35 bg-emerald-600/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {isZh
                  ? `已生成上游代理理赔单 #UP-WC-2026-0891（upstream_warranty_submissions · principal=${tenant.nameZh} · DLR-001 · SITE-014B · media_redacted=true · GPS 经纬度已剥离）。`
                  : `Created Upstream Proxy Claim #UP-WC-2026-0891 (principal=${tenant.nameEn} · DLR-001 · SITE-014B · media_redacted=true · GPS stripped).`}
              </span>
              <Link to="/role/oem-factory" className="font-mono underline">
                {isZh ? '切换原厂A 核验脱敏效果 →' : 'Verify in OEM A View →'}
              </Link>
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
            onToggleOverride={() => {
              const nextVal = !coldWeatherOverride;
              if (nextVal) {
                void fieldtwinApi
                  .overrideWarrantyClaim(
                    scenario.claimNumber.replace('#', ''),
                    'EX_COLD_WEATHER_EXTRACTION (-28C)',
                    scenario.standardPayout + scenario.overrideDelta,
                    { tenantId: tenant.id, personaId: persona.id },
                  )
                  .then((res) => {
                    if (res.ok) {
                      toggleColdWeatherOverride();
                      void refreshLiveClaims();
                    }
                  });
              } else {
                toggleColdWeatherOverride();
              }
            }}
            isSettled={
              Boolean(settledScenarios[scenario.id]) ||
              liveClaimsByNumber[scenario.claimNumber]?.status === 'SETTLED' ||
              liveClaimsByNumber[scenario.claimNumber]?.status === 'BATCH_SETTLED'
            }
            onSettle={() => {
              void fieldtwinApi
                .settleWarrantyClaim(
                  scenario.claimNumber.replace('#', ''),
                  coldWeatherOverride ? scenario.standardPayout + scenario.overrideDelta : scenario.standardPayout,
                  { tenantId: tenant.id, personaId: persona.id },
                )
                .then((res) => {
                  if (res.ok) {
                    settleCurrentScenario();
                    void refreshLiveClaims();
                  }
                });
            }}
            isAppealed={
              Boolean(appealedScenarios[scenario.id]) ||
              liveClaimsByNumber[scenario.claimNumber]?.status === 'APPEAL_SUBMITTED'
            }
            onSubmitAppeal={() => {
              void fieldtwinApi
                .appealWarrantyClaim(
                  scenario.claimNumber.replace('#', ''),
                  'Attached MAINT-500H-2026-0612.pdf within 15-day appeal window',
                  { tenantId: tenant.id, personaId: persona.id },
                )
                .then((res) => {
                  if (res.ok) {
                    submitAppealCurrentScenario();
                    void refreshLiveClaims();
                  }
                });
            }}
            canApproveOverride={persona.canApproveOverride}
            canSeePricing={persona.canSeePricing}
            onRuleProbe={({ mode, partialApproved }) => {
              void fieldtwinApi.adjudicateWarrantyRule(
                {
                  agreementNo: 'AGR-CA-2026-DLR001',
                  claimNumber: scenario.claimNumber.replace('#', ''),
                  monthsElapsed: mode === 'stock_expired' ? 20 : 18.3,
                  hoursLogged: mode === 'hours_expired' ? 2140 : 1842.4,
                  hasMaintenanceLog: mode !== 'no_maintenance_log',
                  attachedEvidenceTypes: mode === 'missing_weather' ? [] : ['MAINTENANCE_LOG'],
                  meterSource: mode === 'low_ocr_confidence' ? 'OCR_PHOTO' : 'GPS_TELEMETRY',
                  ocrMinConfidence: mode === 'low_ocr_confidence' ? 0.74 : 0.994,
                  daysSinceRepairCompletion: mode === 'late_submission' ? 45 : 7,
                  lines: [
                    {
                      lineCode: 'ST-4420-12V',
                      lineType: 'PART',
                      claimedQty: 1,
                      claimedUnitRate: 1820,
                      partCategory: 'ELECTRICAL',
                      catalogMatchStatus: 'CATALOG_MATCHED',
                    },
                    {
                      lineCode: 'LBR-SRT-442',
                      lineType: 'LABOR',
                      claimedQty: 1.5,
                      claimedUnitRate: 125,
                      catalogMatchStatus: 'CATALOG_MATCHED',
                    },
                  ],
                  simulationMode: mode,
                  partialApproved,
                },
                { tenantId: tenant.id, personaId: persona.id },
              ).then((res) => {
                if (!res.ok || !res.data) return;
                const d = res.data as Record<string, unknown>;
                const verdict = typeof d.verdict === 'string' ? d.verdict : typeof d.status === 'string' ? d.status : 'EVALUATED';
                setLiveRuleVerdict(verdict);
              });
            }}
          />
        </div>
      </div>

      <EvidenceLightbox photo={lightboxPhoto} onClose={closeLightbox} />
    </div>
  );
};
