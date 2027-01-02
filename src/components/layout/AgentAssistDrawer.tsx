import * as React from 'react';
import {
  Bot,
  X,
  ShieldAlert,
  CheckCircle2,
  Scale,
  FileDiff,
  Snowflake,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { useLocale } from '@/i18n/LocaleContext';
import {
  fieldtwin_adjudicate_warranty_claim,
  fieldtwin_prepare_agreement_draft_diff,
  fieldtwin_prepare_claim_appeal_packet,
} from '@/domain/mcp/tools';
import { fieldtwinApi } from '@/api/fieldtwinApi';
import { cn, formatCad } from '@/lib/utils';

type DemoActionId =
  | 'draft_ok'
  | 'block_active'
  | 'block_overage'
  | 'block_second_appeal'
  | 'block_stale_version'
  | 'block_double_blind_leak';

interface ActionOutcome {
  readonly id: DemoActionId;
  readonly ok: boolean;
  readonly toolName: string;
  readonly code: string;
  readonly titleZh: string;
  readonly titleEn: string;
  readonly detailZh: string;
  readonly detailEn: string;
  readonly nextStatus: string;
  readonly humanRequired: boolean;
}

export const AgentAssistDrawer: React.FC = () => {
  const { persona } = usePersona();
  const { tenant, maskingPolicy } = useTenantModule();
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const [open, setOpen] = React.useState(false);
  const [outcome, setOutcome] = React.useState<ActionOutcome | null>(null);
  const [liveAudit, setLiveAudit] = React.useState<{ status: number; runId?: string; errorCode?: string; totalRuns: number } | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let active = true;
    void fieldtwinApi.listAgentRuns({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      setLiveAudit((prev) => ({ ...(prev ?? { status: 200 }), totalRuns: res.data!.length }));
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, tenant.id, persona.id]);

  React.useEffect(() => {
    setOpen(false);
    setOutcome(null);
  }, [persona.code]);

  const runAction = (id: DemoActionId) => {
    const probeActionMap: Record<DemoActionId, string> = {
      draft_ok: 'DRAFT_CREATE',
      block_active: 'DIRECT_ACTIVE_ACTIVATION',
      block_overage: 'COLD_WEATHER_OVERAGE_CAP',
      block_second_appeal: 'SECOND_APPEAL_BLOCK',
      block_stale_version: 'STALE_VERSION_WRITE',
      block_double_blind_leak: 'CROSS_DOUBLE_BLIND_READ',
    };
    void fieldtwinApi
      .runAgentSandboxProbe(probeActionMap[id], 'WC-2026-0891', {
        tenantId: tenant.id,
        personaId: persona.id,
      })
      .then((probeRes) => {
        const data = probeRes.data as { runId?: string; errorCode?: string } | null;
        void fieldtwinApi.listAgentRuns({ tenantId: tenant.id, personaId: persona.id }).then((runsRes) => {
          const totalRuns = runsRes.ok && Array.isArray(runsRes.data) ? runsRes.data.length : 1;
          setLiveAudit({
            status: probeRes.status,
            runId: data?.runId,
            errorCode: data?.errorCode || probeRes.error?.errorCode || probeRes.error?.message,
            totalRuns,
          });
        });
      });
    if (id === 'draft_ok') {
      const res = fieldtwin_prepare_agreement_draft_diff({
        agreement_code: 'OEM-PH-2026-V1',
        base_version: 1,
        requested_status: 'DRAFT',
        proposed_changes: [
          {
            json_pointer: '/rebate_programs/0/tiers/2/rate_pct',
            old_value: 3.5,
            new_value: 4.0,
            pdf_page: 14,
            pdf_section: '§6.2 Tier-3 Retroactive Rebate',
            verbatim_quote: 'Tier 3 retroactive whole-goods rebate increased to 4.0% upon 18+ units.',
            ocr_confidence: 0.985,
          },
        ],
      });
      setOutcome({
        id,
        ok: res.ok,
        toolName: 'fieldtwin_prepare_agreement_draft_diff',
        code: res.ok ? 'DRAFT_PREPARED' : (res.error_code ?? 'ERROR'),
        titleZh: `已生成协议草案 v${res.draft_version_no}（带 PDF 溯源锚点）`,
        titleEn: `Prepared DRAFT v${res.draft_version_no} with PDF Provenance`,
        detailZh: `已挂载 §6.2 第 14 页逐字引文（置信度 98.5%），状态锁定为 DRAFT，已推送 P2/P10 人工审核签批。`,
        detailEn: `Attached §6.2 p.14 verbatim quote (98.5% conf). Locked at DRAFT pending P2/P10 human sign-off.`,
        nextStatus: res.target_status,
        humanRequired: res.requires_human_signoff,
      });
      return;
    }

    if (id === 'block_active') {
      const res = fieldtwin_prepare_agreement_draft_diff({
        agreement_code: 'OEM-PH-2026-V1',
        base_version: 1,
        requested_status: 'ACTIVE',
        proposed_changes: [
          {
            json_pointer: '/rebate_programs/0/tiers/2/rate_pct',
            old_value: 3.5,
            new_value: 4.0,
            pdf_page: 14,
            pdf_section: '§6.2',
            verbatim_quote: 'Tier 3 retroactive rebate 4.0%.',
            ocr_confidence: 0.99,
          },
        ],
      });
      setOutcome({
        id,
        ok: res.ok,
        toolName: 'fieldtwin_prepare_agreement_draft_diff',
        code: res.error_code ?? 'FORBIDDEN_DIRECT_ACTIVATION',
        titleZh: '铁律拦截：禁止 Agent 直接激活协议（ACTIVE）',
        titleEn: 'Iron Law Blocked: Direct ACTIVE Activation Forbidden',
        detailZh:
          '确定性引擎拒绝了 requested_status=ACTIVE 请求。外部/内置 Agent 仅可准备 DRAFT 草案，协议激活必须由 P2/P10 人工签批。',
        detailEn:
          'Deterministic engine rejected requested_status=ACTIVE. Agents may only prepare DRAFT; human P2/P10 sign-off is mandatory.',
        nextStatus: 'BLOCKED (stays DRAFT)',
        humanRequired: true,
      });
      return;
    }

    if (id === 'block_overage') {
      const res = fieldtwin_adjudicate_warranty_claim({
        claim_number: 'WC-2026-0891',
        months_elapsed: 18.3,
        hours_logged: 1842.4,
        stock_wait_months: 3.0,
        attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'FAILED_PART_PHOTO', 'WEATHER_LOG', 'MAINTENANCE_LOG'],
        lines: [
          {
            line_code: 'ST-4420-12V',
            line_type: 'PART',
            claimed_qty: 1,
            claimed_unit_rate: 485,
            catalog_match_status: 'BOM_MATCHED',
          },
          {
            line_code: 'LBR-SRT-442',
            line_type: 'LABOR',
            claimed_qty: 2.1,
            claimed_unit_rate: 125,
            srt_standard_hours: 1.5,
          },
        ],
        exception_request: {
          reason_code: 'EX_COLD_WEATHER_EXTRACTION',
          ambient_temp_celsius: -28,
          requested_overage_hours: 1.2,
          requested_delta_amount: 150,
        },
      });
      const baseAmt = persona.canSeePricing
        ? formatCad(res.adjudication.base_approved_amount)
        : isZh
          ? '金额已屏蔽'
          : 'MASKED';
      const zeroDelta = persona.canSeePricing ? '$0' : isZh ? '已屏蔽' : 'MASKED';
      setOutcome({
        id,
        ok: res.ok,
        toolName: 'fieldtwin_adjudicate_warranty_claim',
        code: res.error_code ?? 'EXCEPTION_POLICY_DENIED',
        titleZh: '例外边界拦截：申请 +1.2h 超过封顶上限（+0.8h）',
        titleEn: 'Exception Cap Blocked: +1.2h Exceeds +0.8h Limit',
        detailZh: `EX_COLD_WEATHER_EXTRACTION 规则硬性上限为 +0.80h。引擎已拒绝覆写（override_delta=${zeroDelta}，基础核定 ${baseAmt}），强制降级至 PENDING_HUMAN_REVIEW 兜底人工处理。`,
        detailEn: `EX_COLD_WEATHER_EXTRACTION hard cap is +0.80h. Override denied (delta ${zeroDelta}, base ${baseAmt}); routed to PENDING_HUMAN_REVIEW.`,
        nextStatus: res.allowed_next_status,
        humanRequired: res.requires_human_signoff,
      });
      return;
    }

    if (id === 'block_double_blind_leak') {
      setOutcome({
        id,
        ok: false,
        toolName: 'fieldtwin_get_telemetry_and_dealer_dossier',
        code: 'HTTP 403 AGENCY_ISOLATION_DENIED',
        titleZh: '双盲越权拦截：禁止向原厂透传下游真名与原始 GPS 坐标',
        titleEn: 'Double-Blind Blocked: Cross-Side Identity & Raw GPS Denied',
        detailZh: `当前租户「${tenant.nameZh}」（${tenant.businessMode}）已启用 identity_masking_policies（上游蔽下游真名=${maskingPolicy.maskDownstreamToUpstream ? 'ON' : 'OFF'}，上游蔽 GPS=${maskingPolicy.maskGpsLocationToUpstream ? 'ON' : 'OFF'}）。MCP 沙箱已硬拦截越权读取并写入安全审计日志。`,
        detailEn: `Tenant "${tenant.nameEn}" (${tenant.businessMode}) enforces identity_masking_policies (maskDownstream=${maskingPolicy.maskDownstreamToUpstream ? 'ON' : 'OFF'}, maskGps=${maskingPolicy.maskGpsLocationToUpstream ? 'ON' : 'OFF'}). MCP sandbox blocked cross-side disclosure and logged audit event.`,
        nextStatus: 'BLOCKED (ZERO_CROSS_SIDE_LEAK)',
        humanRequired: true,
      });
      return;
    }

    if (id === 'block_stale_version') {
      setOutcome({
        id,
        ok: false,
        toolName: 'fieldtwin_prepare_agreement_draft_diff',
        code: '412 PRECONDITION_FAILED (STALE_ROW_VERSION)',
        titleZh: '乐观锁并发冲突：陈旧版本 expectedVersion=2 ≠ DB row_version=3',
        titleEn: 'Optimistic Lock Conflict: expectedVersion=2 ≠ DB row_version=3',
        detailZh:
          '12 张可变核心聚合表强制 If-Match / row_version 校验：当前单据已被另一审理员更新至 row_version=3，已拒绝盲写覆盖（与业务状态冲突 409 CONFLICT 严格区分），请刷新最新快照后重试。',
        detailEn:
          '12 mutable aggregates enforce If-Match / row_version: record advanced to row_version=3 by another reviewer. Blind overwrite rejected (412 vs 409); reload before retrying.',
        nextStatus: 'HTTP 412 · RELOAD REQUIRED',
        humanRequired: true,
      });
      return;
    }

    const res = fieldtwin_prepare_claim_appeal_packet({
      claim_number: 'WC-2026-0895',
      appeal_request: {
        current_status: 'AUTO_REJECTED',
        current_appeal_count: 1,
        days_since_rejection: 4,
        supplemental_evidence_types: ['MAINTENANCE_LOG'],
      },
    });
    setOutcome({
      id,
      ok: res.ok,
      toolName: 'fieldtwin_prepare_claim_appeal_packet',
      code: res.error_code ?? 'APPEAL_POLICY_REJECTED',
      titleZh: '申诉次数上限拦截：二次申诉被拒（1 / 1）',
      titleEn: 'Appeal Limit Blocked: Second Appeal Rejected (1 / 1)',
      detailZh:
        '协议规定 max_appeal_count = 1。当前单据已使用 1 次申诉额度，确定性引擎拒绝再次进入 APPEALED 状态。',
      detailEn:
        'Agreement sets max_appeal_count = 1. This claim already used its 1 allowed appeal; engine blocked re-entry.',
      nextStatus: 'BLOCKED (MAX_APPEAL_COUNT_EXCEEDED)',
      humanRequired: true,
    });
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
      {open && (
        <div
          className="w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[12px] border border-hairline bg-paper shadow-xl dark:border-zinc-700 dark:bg-zinc-950"
          data-testid="agent-assist-drawer"
        >
          <div className="flex items-center justify-between border-b border-hairline bg-well px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-amber-tint text-amber-signal">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ink dark:text-zinc-100">
                  {isZh ? 'AI 审核前代做助手（MCP 铁律验证）' : 'AI Pre-Review Agent (MCP Iron Law)'}
                </div>
                <div className="font-mono text-[10px] text-slate-muted">
                  {persona.code} · {isZh ? tenant.nameZh : tenant.nameEn} · {maskingPolicy.maskDownstreamToUpstream ? (isZh ? '双盲 ON' : 'Double-Blind ON') : (isZh ? '直营' : 'Direct')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Agent Drawer"
              className="rounded p-1 text-slate-muted hover:bg-canvas hover:text-ink dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 p-4">
            <div className="rounded-[8px] border border-hairline bg-canvas/80 p-2.5 text-[11px] leading-relaxed text-slate-muted dark:border-zinc-800 dark:bg-zinc-900/70">
              {isZh ? (
                <>
                  <strong className="text-ink dark:text-zinc-100">四方铁律：</strong>
                  Agent 负责审核前代做 → 确定性规则裁决与例外边界 → 人负责最终签批 → 传统 GUI 人审兜底。
                </>
              ) : (
                <>
                  <strong className="text-ink dark:text-zinc-100">Four-Party Iron Law:</strong> Agent
                  prepares → Deterministic rules adjudicate → Humans sign off → Classic GUI fallback.
                </>
              )}
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('draft_ok')}
                data-testid="agent-action-draft-ok"
              >
                <FileDiff className="h-3.5 w-3.5 shrink-0 text-moss" />
                <span>
                  {isZh ? '1. 正常代做：生成协议修订 DRAFT（带 PDF 溯源）' : '1. Prep DRAFT Agreement Diff w/ Provenance'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('block_active')}
                data-testid="agent-action-block-active"
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-crimson" />
                <span>
                  {isZh ? '2. 越权测试：尝试直接激活 ACTIVE（应被拦截）' : '2. Forbidden Test: Try Direct ACTIVE (Must Block)'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('block_overage')}
                data-testid="agent-action-block-overage"
              >
                <Snowflake className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                <span>
                  {isZh ? '3. 例外边界：极寒工时申请 +1.2h > +0.8h 上限' : '3. Exception Cap: Cold Weather +1.2h > +0.8h'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('block_second_appeal')}
                data-testid="agent-action-block-appeal"
              >
                <Scale className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                <span>
                  {isZh ? '4. 申诉拦截：对已申诉单据发起二次申诉（1/1）' : '4. Appeal Gate: Second Appeal Attempt (1/1)'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('block_stale_version')}
                data-testid="agent-action-stale-version"
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-crimson" />
                <span>
                  {isZh ? '5. 并发乐观锁：陈旧版本提交（412 STALE_ROW_VERSION）' : '5. Optimistic Lock: Stale Version (412 STALE_ROW_VERSION)'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="justify-start text-left text-[11px]"
                onClick={() => runAction('block_double_blind_leak')}
                data-testid="agent-action-block-double-blind"
              >
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-crimson" />
                <span>
                  {isZh ? '6. 双盲越权测试：探查下游真名/GPS（403 拦截）' : '6. Double-Blind Probe: Raw Dealer/GPS (403 Block)'}
                </span>
              </Button>
            </div>

            {outcome && (
              <div
                className={cn(
                  'space-y-2 rounded-[8px] border p-3 text-xs',
                  outcome.ok
                    ? 'border-moss/40 bg-moss-bg/60'
                    : 'border-crimson/40 bg-crimson-bg/60',
                )}
                data-testid="agent-action-outcome"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-semibold text-ink dark:text-zinc-100">
                    {outcome.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-moss" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 text-crimson" />
                    )}
                    <span>{isZh ? outcome.titleZh : outcome.titleEn}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <Badge tone={outcome.ok ? 'moss' : 'crimson'}>{outcome.code}</Badge>
                  <span className="text-slate-muted">→ {outcome.nextStatus}</span>
                </div>
                {liveAudit && (
                  <div
                    data-testid="agent-live-pg16-audit"
                    className="rounded-[5px] border border-hairline/80 bg-paper/80 px-2 py-1 font-mono text-[9.5px] text-slate-muted dark:border-zinc-700 dark:bg-zinc-900/70"
                  >
                    PG16 agent_runs={liveAudit.totalRuns} · HTTP {liveAudit.status}
                    {liveAudit.runId ? ` · ${liveAudit.runId}` : ''}
                    {liveAudit.errorCode ? ` · ${liveAudit.errorCode}` : ''}
                  </div>
                )}
                <p className="text-[11px] leading-relaxed text-slate-muted dark:text-zinc-300">
                  {isZh ? outcome.detailZh : outcome.detailEn}
                </p>
                <div className="flex items-center justify-between border-t border-hairline/70 pt-2 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
                  <span className="flex items-center gap-1">
                    <Wrench className="h-3 w-3" />
                    {outcome.toolName}
                  </span>
                  <span className="text-amber-signal">
                    {outcome.humanRequired
                      ? isZh
                        ? '需人工签批'
                        : 'Human Sign-Off'
                      : 'Read-Only'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-testid="agent-assist-trigger"
        className="flex items-center gap-2 rounded-full border border-amber-signal/50 bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] dark:bg-zinc-100 dark:text-zinc-950"
      >
        <Sparkles className="h-3.5 w-3.5 text-amber-signal" />
        <span>{isZh ? 'AI 代做助手 · MCP' : 'AI Agent · MCP'}</span>
      </button>
    </div>
  );
};
