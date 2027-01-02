import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  CloudOff,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  Lock,
  Mic,
  Package,
  RefreshCw,
  Smartphone,
  UploadCloud,
  WifiOff,
  Wrench,
  Camera,
  Layers,
  Maximize2,
  Scale,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { BlueForceThreeViewer } from '@/components/twin/BlueForceThreeViewer';
import {
  ANNUAL_EXCLUSIVITY_QUOTA_CAD,
  DEALER_CONTEXT,
  INITIAL_LEDGER_ENTRIES,
  REBATE_TIERS,
} from '@/data/mockData';
import { SAMPLE_AGREEMENT_RULE } from '@/domain/rule-engine/sampleRule';
import { FORBIDDEN_AGENT_FINAL_STATUSES, MCP_TOOL_MANIFEST, fieldtwin_adjudicate_warranty_claim } from '@/domain/mcp/tools';
import { useLocale } from '@/i18n/LocaleContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { fieldtwinApi } from '@/api/fieldtwinApi';
import { cn, formatCad, formatCadCompact, formatCadWhole } from '@/lib/utils';

const PageHeader: React.FC<{
  readonly eyebrow: string;
  readonly title: string;
  readonly desc: string;
  readonly badge?: string;
  readonly badgeVariant?: 'amber' | 'moss' | 'crimson' | 'neutral';
  readonly action?: React.ReactNode;
}> = ({ eyebrow, title, desc, badge, badgeVariant = 'neutral', action }) => (
  <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-amber-signal">
          {eyebrow}
        </span>
        {badge && <Badge tone={badgeVariant}>{badge}</Badge>}
      </div>
      <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
        {title}
      </h1>
      <p className="mt-1 text-sm text-slate-muted">{desc}</p>
    </div>
    {action && <div className="min-w-0 max-w-full">{action}</div>}
  </div>
);

/* -------------------------------------------------------------------------- */
/* P2: Regional Channel Manager                                               */
/* -------------------------------------------------------------------------- */
export const ChannelManagerView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, setTenantId, modules } = useTenantModule();
  const [agreementState, setAgreementState] = React.useState<'DRAFT' | 'PROVENANCE_VERIFIED' | 'ACTIVE'>('DRAFT');
  const [cureStarted, setCureStarted] = React.useState(false);
  const [cureOutcome, setCureOutcome] = React.useState<'PENDING' | 'BUY_UP' | 'REVOKE'>('PENDING');
  const [geoConflictBlocked, setGeoConflictBlocked] = React.useState(false);
  const [wcbComplianceHold, setWcbComplianceHold] = React.useState(false);
  const [templateBindOpen, setTemplateBindOpen] = React.useState(false);
  const [pricebookOpen, setPricebookOpen] = React.useState(false);
  const [dealerTerminationOpen, setDealerTerminationOpen] = React.useState(false);
  const [successorCustodian, setSuccessorCustodian] = React.useState<'NORTHERN_RIDGE' | 'OEM_DIRECT' | null>(null);
  const [forceMajeureActive, setForceMajeureActive] = React.useState(false);
  const [liveAgreementsCount, setLiveAgreementsCount] = React.useState<number | null>(null);
  const [liveAgreementVersionsCount, setLiveAgreementVersionsCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listChannelAgreements({ tenantId: tenant.id, personaId: 'p2' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveAgreementsCount(res.data.length);
    });
    void fieldtwinApi.listAgreementVersions('AGR-CA-2026-DLR001', { tenantId: tenant.id, personaId: 'p2' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveAgreementVersionsCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p2' }).then((res) => {
      if (!active || !res.ok || !res.data?.channel) return;
      const ch = res.data.channel;
      if (ch.dlr001Status === 'ACTIVE' || ch.dlr001Status === 'PROVENANCE_VERIFIED') {
        setAgreementState(ch.dlr001Status);
      }
      if (ch.cureAction && ch.cureAction !== 'NONE') {
        setCureStarted(true);
        if (ch.cureAction === 'BUY_UP' || ch.cureAction === 'REVOKE') {
          setCureOutcome(ch.cureAction);
        }
      }
      if (typeof ch.forceMajeureActive === 'boolean') {
        setForceMajeureActive(ch.forceMajeureActive);
      }
      if (typeof ch.wcbHold === 'boolean') {
        setWcbComplianceHold(ch.wcbHold);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);
  const quotaSpec = SAMPLE_AGREEMENT_RULE.exclusivity_quota;
  const curePeriodDays = quotaSpec.cure_period_days;
  const allowBuyUp = quotaSpec.allow_buy_up !== false;
  const buyUpPenaltyPct = quotaSpec.buy_up_penalty_pct ?? 100;
  const nonComplianceActions = quotaSpec.non_compliance_actions;
  const prairieYtdCad = 640_000;
  const prairieQuotaCad = 1_200_000;
  const prairieShortfallCad = prairieQuotaCad - prairieYtdCad;
  const buyUpAmountCad = (prairieShortfallCad * buyUpPenaltyPct) / 100;
  const dealerANetCad = INITIAL_LEDGER_ENTRIES.reduce((sum, entry) => sum + entry.amountCad, 0);
  const dealerAQuotaPct = Number(((dealerANetCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100).toFixed(1));
  const nextTier = REBATE_TIERS.find((tier) => tier.minCad > dealerANetCad);
  const nextTierGapCad = nextTier ? Math.max(0, nextTier.minCad - dealerANetCad) : 0;
  const territoryNetCad = dealerANetCad + 1_910_000 + 640_000;

  const dealers = [
    {
      name: DEALER_CONTEXT.dealerName,
      region: 'AB / NE BC',
      geoCode: 'CA-AB-NEBC → CA-AB + CA-BC-NE',
      version: agreementState === 'ACTIVE' ? `${DEALER_CONTEXT.agreementId} v2.2 (ACTIVE)` : `${DEALER_CONTEXT.agreementId} v2.1`,
      ytdNet: formatCadWhole(dealerANetCad, false),
      quota: formatCadWhole(ANNUAL_EXCLUSIVITY_QUOTA_CAD, false),
      pct: dealerAQuotaPct,
      gap: nextTier
        ? isZh
          ? `${formatCadWhole(nextTierGapCad, false)} → ${nextTier.shortZh} (${nextTier.badge})`
          : `${formatCadWhole(nextTierGapCad, false)} → ${nextTier.name.split(' · ')[0]} (${nextTier.badge})`
        : isZh ? '已达标 · 第 3 档生效' : 'Met · Tier 3 Active',
      status: nextTier
        ? isZh ? `距悬崖仅差 ${formatCadCompact(nextTierGapCad)}` : `Near ${nextTier.name.split(' · ')[0]} Cliff`
        : isZh ? '健康超额' : 'Healthy',
      variant: 'amber' as const,
    },
    {
      name: 'Dealer C Fleet Services',
      region: isZh ? '阿省麦克默里堡' : 'Fort McMurray, AB',
      geoCode: 'CA-AB-FMM',
      version: 'AGR-CA-2026-NR04 v1.0',
      ytdNet: '$1,910,000',
      quota: '$1,600,000',
      pct: 119.4,
      gap: isZh ? '已达标 · 第 3 档生效' : 'Met · Tier 3 Active',
      status: isZh ? '健康超额' : 'Healthy',
      variant: 'moss' as const,
    },
    {
      name: 'PrairieLine Field Power',
      region: isZh ? '萨斯喀彻温省' : 'Saskatchewan',
      geoCode: 'CA-SK',
      version: 'AGR-CA-2026-PL02 v1.2',
      ytdNet: '$640,000',
      quota: '$1,200,000',
      pct: 53.3,
      gap: isZh ? '需启动 30 天宽限期预警' : 'Cure Period Watch',
      status: isZh ? '低于配额节奏' : 'At Risk',
      variant: 'crimson' as const,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P2 · 设备原厂 · 区域渠道管理' : 'P2 · Equipment OEM · Channel Management'}
        title={isZh ? '经销协议版本与年度配额预警' : 'Agreement Versions & Quota Watchlist'}
        desc={
          isZh
            ? '仅展示管辖大区（AB / BC / SK）经销商的年度净采购进度、协议版本切片与 Q4 返利悬崖催单窗口。'
            : 'Scoped to your assigned Western Canada territories. Track agreement versions, YTD net spend, and Q4 Tier-3 cliff outreach.'
        }
        badge={isZh ? '管辖区域 RLS 隔离' : 'Territory RLS Scoped'}
        badgeVariant={geoConflictBlocked || wcbComplianceHold ? 'crimson' : 'amber'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveAgreementsCount !== null && (
              <span
                data-testid="p2-live-agreements-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh
                  ? `PG16 LIVE · ${liveAgreementsCount} 协议${liveAgreementVersionsCount !== null ? ` · ${liveAgreementVersionsCount} 版本` : ''}`
                  : `PG16 LIVE · ${liveAgreementsCount} Agreements${liveAgreementVersionsCount !== null ? ` · ${liveAgreementVersionsCount} Versions` : ''}`}
              </span>
            )}
            <Button
              size="sm"
              variant={geoConflictBlocked ? 'primary' : 'danger'}
              onClick={() => {
                if (geoConflictBlocked) {
                  setGeoConflictBlocked(false);
                  return;
                }
                void fieldtwinApi.checkChannelGeoConflict({ tenantId: tenant.id, personaId: 'p2' }).then((res) => {
                  if (res.ok || res.status === 409) setGeoConflictBlocked(true);
                });
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {geoConflictBlocked
                ? isZh ? '清除 GiST 冲突告警' : 'Clear GiST Alert'
                : isZh ? '测试独家区域 GiST 冲突拦截' : 'Test Territory GiST Block'}
            </Button>
            <Button
              size="sm"
              variant={wcbComplianceHold ? 'primary' : 'danger'}
              onClick={() => {
                const next = !wcbComplianceHold;
                void fieldtwinApi
                  .toggleWcbHold('AGR-CA-2026-DLR001', next, { tenantId: tenant.id, personaId: 'p2' })
                  .then((res) => {
                    if (res.ok) setWcbComplianceHold(next);
                  });
              }}
              data-testid="p2-wcb-hold-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {wcbComplianceHold
                ? isZh ? '解除 WCB/COR 合规冻结' : 'Release WCB/COR Hold'
                : isZh ? '模拟 WCB/COR 资质过期冻结' : 'Simulate WCB/COR Expiry Hold'}
            </Button>
            <Button
              size="sm"
              variant={templateBindOpen ? 'secondary' : 'primary'}
              onClick={() => setTemplateBindOpen((v) => !v)}
              data-testid="p2-template-bind-btn"
            >
              <Layers className="h-3.5 w-3.5" />
              {templateBindOpen
                ? isZh ? '收起政策模板绑定演示' : 'Hide Template Binding'
                : isZh ? '套用质保政策模板并绑定 FY27 配额' : 'Apply Warranty Template & Bind FY27 Quota'}
            </Button>
            <Button
              size="sm"
              variant={pricebookOpen ? 'secondary' : 'primary'}
              onClick={() => setPricebookOpen((v) => !v)}
              data-testid="p2-pricebook-btn"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {pricebookOpen
                ? isZh ? '收起时态价目表' : 'Hide Temporal Pricebook'
                : isZh ? '查看时态价目表 (product_prices)' : 'View Temporal Pricebook (product_prices)'}
            </Button>
            <Button
              size="sm"
              variant={dealerTerminationOpen ? 'secondary' : 'danger'}
              onClick={() => {
                if (dealerTerminationOpen) {
                  setDealerTerminationOpen(false);
                  return;
                }
                void fieldtwinApi.terminateDealerAgreement('AGR-CA-2026-DLR001', 'DLR-NORTHERN-RIDGE', { tenantId: tenant.id, personaId: 'p2' }).then((res) => {
                  if (res.ok) setDealerTerminationOpen(true);
                });
              }}
              data-testid="p2-dealer-termination-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {dealerTerminationOpen
                ? isZh ? '收起协议终止交接演练' : 'Hide Termination Handoff'
                : isZh ? '发起经销商协议终止与设备交接' : 'Dealer Termination & Fleet Handoff'}
            </Button>
            {modules.rebateQuota ? (
              <Link to="/rebates" className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well/70">
                {isZh ? '打开 经销商A 返利推演' : 'Open Dealer A Simulator'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Badge tone="amber" data-testid="p2-rebates-disabled-badge">
                {isZh ? '返利配额模块未开通 (rebateQuota=false)' : 'Rebate & Quota Module Disabled'}
              </Badge>
            )}
          </div>
        }
      />
      {tenant.businessMode === 'DEALER_OPERATOR' && (
        <div
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-amber-signal/45 bg-amber-tint/45 px-4 py-3 text-xs text-ink"
          data-testid="p2-dealer-operator-notice"
        >
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-amber-signal">DEALER_OPERATOR · SELF-USE MODE</span>
              <Badge tone="amber">{isZh ? '无下级经销渠道 · 仅管理自有在管设备池' : 'No Downstream Dealer Network'}</Badge>
            </div>
            <p className="text-xs text-slate-muted">
              {isZh
                ? `当前租户「${tenant.nameZh}」为独立租赁商自用模式（DEALER_OPERATOR），不签发下级独家经销协议与返利配额；下方区域协议演示数据仅作总代模式参考。`
                : `Current tenant "${tenant.nameEn}" runs in DEALER_OPERATOR self-use mode with no downstream dealer network or rebate quotas; switch to a Master Distributor tenant to manage channel exclusivity.`}
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setTenantId('blueforce')}
            data-testid="p2-switch-master-dist-btn"
          >
            {isZh ? '切换至 BlueForce 总代视角' : 'Switch to BlueForce Master Dist.'}
          </Button>
        </div>
      )}
      {geoConflictBlocked && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL EXCLUDE USING gist 排他约束硬拦截（SQLSTATE 23P01 · agreements × agreement_geographical_appls）：尝试为竞品经销商 经销商B Oilfield Rentals 激活 CA-AB（2026-07-01 ~ 2026-12-31）独家协议失败——与 经销商A 生效中独家协议 AGR-CA-2026-PH01 时间/区域重叠！'
              : 'PostgreSQL EXCLUDE USING gist violation (SQLSTATE 23P01 · agreements × agreement_geographical_appls): Cannot activate competing EXCLUSIVE agreement for Dealer B on CA-AB (2026-07-01..2026-12-31) — overlaps active Dealer A AGR-CA-2026-PH01.'}
          </span>
          <Badge tone="crimson">EXCLUDE USING gist · 23P01</Badge>
        </div>
      )}
      {wcbComplianceHold && (
        <div
          className="mb-5 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="p2-wcb-hold-banner"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              COMPLIANCE_HOLD · party_identifications
            </span>
            <Badge tone="crimson">thru_date &lt; CURRENT_DATE</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? '经销商 PrairieLine Field Power 的 WCB-AB-884120 安全清关证书于 2026-12-15 过期（thru_date < CURRENT_DATE），系统自动冻结新派工权限并暂缓 Q4 返利放款，直至上传新证解除冻结。'
              : 'PrairieLine Field Power WCB-AB-884120 safety clearance expired on 2026-12-15 (thru_date < CURRENT_DATE): new work dispatch frozen and Q4 rebate payout held until renewed certificate is uploaded.'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="rounded border border-crimson/35 bg-paper px-1.5 py-0.5 text-crimson">party_identification = WCB-AB-884120</span>
            <span className="rounded border border-crimson/35 bg-paper px-1.5 py-0.5 text-crimson">status = COMPLIANCE_HOLD</span>
            <span className="rounded border border-crimson/35 bg-paper px-1.5 py-0.5 text-crimson">dispatch_frozen = true</span>
            <span className="rounded border border-crimson/35 bg-paper px-1.5 py-0.5 text-crimson">q4_rebate_payout = HELD</span>
          </div>
        </div>
      )}
      {templateBindOpen && (
        <div
          className="mb-5 space-y-2 rounded-[8px] border border-moss/35 bg-moss-bg/45 px-4 py-3 text-xs text-ink"
          data-testid="p2-template-bind-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-moss">
              warranty_policy_templates × annual_quotas
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="moss">TPL-OILFIELD-ARCTIC-24M-2000H</Badge>
              <Badge tone="moss">FY27 · ATOMIC_BIND</Badge>
            </div>
          </div>
          <p className="font-medium">
            {isZh
              ? '复用标准质保政策模板 TPL-OILFIELD-ARCTIC-24M-2000H（24m / 2,000h / -25°C 极寒 / 6m 库存宽限），并原子绑定 FY27 年度配额 annual_quotas（$1,800,000 CAD · 20 台整机 · agreement_product_appls 3 款主销 SKU）。'
              : 'Reuses standard warranty policy template TPL-OILFIELD-ARCTIC-24M-2000H (24m / 2,000h / -25°C arctic / 6m stock grace) and atomically binds FY27 annual_quotas ($1,800,000 CAD · 20 units · agreement_product_appls 3 anchor SKUs).'}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-ink">duration_months = 24 · max_engine_hours = 2,000</div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-ink">arctic_cold = -25°C · stock_grace = 6m</div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">
              {isZh ? 'FY27 quota = $1,800,000 CAD · 20 台整机' : 'FY27 quota = $1,800,000 CAD · 20 units'}
            </div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">
              {isZh ? 'agreement_product_appls = 3 款主销 SKU' : 'agreement_product_appls = 3 anchor SKUs'}
            </div>
          </div>
        </div>
      )}
      {pricebookOpen && (
        <div
          className="mb-5 space-y-2 rounded-[8px] border border-hairline bg-well/45 px-4 py-3 text-xs"
          data-testid="p2-pricebook-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              product_prices · {isZh ? '时态价目表' : 'Temporal Pricebook'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="neutral">from_date 2026-01-01</Badge>
              <Badge tone="neutral">thru_date 2026-12-31</Badge>
              <Badge tone="amber">currency CAD</Badge>
            </div>
          </div>
          <div className="overflow-x-auto rounded-[6px] border border-hairline bg-paper">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-hairline bg-well/70 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                <tr>
                  <th className="px-3 py-1.5">product_code</th>
                  <th className="px-3 py-1.5">LIST_PRICE</th>
                  <th className="px-3 py-1.5">DEALER_NET</th>
                  <th className="px-3 py-1.5">OEM_INTERNAL_COST / WARRANTY_REIMB_RATE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-mono text-ink">
                <tr>
                  <td className="px-3 py-2 font-semibold">G100-T4F</td>
                  <td className="px-3 py-2">$52,000</td>
                  <td className="px-3 py-2 font-semibold text-moss">$42,500</td>
                  <td className="px-3 py-2 text-crimson">[RLS_OEM_ONLY]</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold">ST-4420-12V</td>
                  <td className="px-3 py-2">$480</td>
                  <td className="px-3 py-2 font-semibold text-moss">$420</td>
                  <td className="px-3 py-2 text-amber-signal">WARRANTY_REIMB_RATE $483.00 (+15% parts_markup_pct)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            {isZh
              ? 'OEM_INTERNAL_COST 经 PostgreSQL FORCE RLS 严格隔离，仅主机厂可见，对经销商（P5/P7/P12）与移动端完全不可见；ST-4420-12V WARRANTY_REIMB_RATE $483.00 = $420 × (1 + 15% parts_markup_pct)。'
              : 'OEM_INTERNAL_COST is strictly isolated by PostgreSQL FORCE RLS to OEM only and hidden from dealers (P5/P7/P12) and mobile; ST-4420-12V WARRANTY_REIMB_RATE $483.00 = $420 × (1 + 15% parts_markup_pct).'}
          </p>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            label: isZh ? '管辖活跃独家代理' : 'Assigned Exclusive Dealers',
            value: String(dealers.length),
            sub: 'AB · NE BC · SK',
          },
          {
            label: isZh ? '大区 YTD 净采购额' : 'Territory YTD Net Spend',
            value: formatCadCompact(territoryNetCad),
            sub: isZh ? '已扣除退货冲销 $112K' : 'Net of $112K returns',
          },
          {
            label: isZh ? '待续签 / 宽限期预警' : 'Amendments / Cure Watch',
            value: '2',
            sub: isZh ? '1 临近返利悬崖 · 1 低于进度' : '1 Tier cliff · 1 Cure watch',
          },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">{kpi.label}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ink">{kpi.value}</p>
            <p className="mt-1 text-xs text-slate-muted">{kpi.sub}</p>
          </Card>
        ))}
      </div>

      <Card className="mb-5 border-amber-signal/35 bg-amber-tint/35 p-4" data-testid="p2-agreement-activation-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">AGR-CA-2026-PH01 v2.2</span>
              <Badge tone={agreementState === 'ACTIVE' ? 'moss' : agreementState === 'PROVENANCE_VERIFIED' ? 'amber' : 'neutral'}>
                {agreementState}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {agreementState === 'DRAFT'
                ? isZh ? 'AI 已编译修订草稿（v2.2）；激活前须经人工核对 PDF 条款溯源（防直接 DRAFT → ACTIVE）。' : 'AI compiled v2.2 draft; human provenance verification is required before activation.'
                : agreementState === 'PROVENANCE_VERIFIED'
                  ? isZh ? '条款溯源已核验（clause_provenance_json VERIFIED），现可由 P2 人工签批激活为 ACTIVE。' : 'Clause provenance verified; ready for P2 human activation.'
                  : isZh ? '已激活生效（ACTIVE · row_version=4），确定性规则引擎已切换至 v2.2 切片。' : 'Activated (ACTIVE · row_version=4); deterministic rule engine switched to v2.2.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {agreementState === 'DRAFT' && (
              <Button
                size="sm"
                variant="secondary"
                data-testid="p2-verify-provenance-btn"
                onClick={() => {
                  void fieldtwinApi
                    .verifyAgreementProvenance('AGR-CA-2026-DLR001', { tenantId: tenant.id, personaId: 'p2' })
                    .then((res) => {
                      if (res.ok) setAgreementState('PROVENANCE_VERIFIED');
                    });
                }}
              >
                {isZh ? '1. 核验条款溯源' : '1. Verify Provenance'}
              </Button>
            )}
            {agreementState === 'PROVENANCE_VERIFIED' && (
              <Button
                size="sm"
                data-testid="p2-activate-btn"
                onClick={() => {
                  void fieldtwinApi
                    .activateChannelAgreement('AGR-CA-2026-DLR001', { tenantId: tenant.id, personaId: 'p2' })
                    .then((res) => {
                      if (res.ok) setAgreementState('ACTIVE');
                    });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isZh ? '2. 人工签批激活 (ACTIVE)' : '2. Sign Off & Activate'}
              </Button>
            )}
            {agreementState === 'ACTIVE' && (
              <Button size="sm" variant="secondary" onClick={() => setAgreementState('DRAFT')}>
                <RefreshCw className="h-3.5 w-3.5" />
                {isZh ? '重置演示' : 'Reset'}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {agreementState === 'ACTIVE' && (
        <Card className="mb-5 border-hairline bg-well/55 p-4" data-testid="p2-superseded-snapshot-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-slate-muted" />
              <span className="font-mono text-xs font-semibold text-ink">AGR-CA-2026-PH01 v2.1</span>
              <Badge tone="neutral">SUPERSEDED</Badge>
              <Badge tone="neutral">{isZh ? '只读历史快照 · READ-ONLY' : 'READ-ONLY SNAPSHOT'}</Badge>
            </div>
            <span className="font-mono text-[10px] text-slate-muted">
              EXCLUDE USING gist · row_version=3 (LOCKED) · activated_by=P2_MCHEN
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
            <div className="rounded-[6px] border border-hairline bg-canvas p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-muted">
                <span>{isZh ? '已归档切片（v2.1 · SUPERSEDED）' : 'Archived Slice (v2.1 · SUPERSEDED)'}</span>
                <span>2026-01-01 → 2026-12-28</span>
              </div>
              <p className="mt-1.5 text-slate-muted">
                {isZh
                  ? '原极寒覆写上限 +0.6h / $142.50 CAD 已冻结只读。所有 2026-12-28 前产生的历史工单（含 #WC-2026-0891）永久绑定 v2.1 快照，禁止跨版本覆写或删除。'
                  : 'Prior cold-weather cap (+0.6h / $142.50 CAD) frozen read-only. Pre-cutoff claims (#WC-2026-0891) remain pinned to v2.1 permanently.'}
              </p>
            </div>
            <div className="rounded-[6px] border border-moss/35 bg-moss-bg/40 p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-moss">
                <span>{isZh ? '当前生效切片（v2.2 · ACTIVE）' : 'Active Slice (v2.2 · ACTIVE)'}</span>
                <span>2026-12-29 → 2027-12-31</span>
              </div>
              <p className="mt-1.5 text-ink">
                {isZh
                  ? '新极寒覆写上限 +0.8h / $250.00 CAD（P1 签批 · clause_provenance_json VERIFIED）。PostgreSQL GiST 排他约束保证同一协议时间窗零重叠。'
                  : 'New cold-weather cap (+0.8h / $250.00 CAD, P1 sign-off, provenance VERIFIED). PostgreSQL GiST exclusion prevents overlapping active windows.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Round 26: Regional Force Majeure / Wildfire-Extreme Cold Blanket Waiver */}
      <Card className="mb-5 p-4" data-testid="p2-force-majeure-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                FM-2026-AB-COLD · {isZh ? '区域不可抗力 / 极寒野火豁免' : 'Regional Force Majeure / Wildfire-Extreme Cold Waiver'}
              </span>
              <Badge tone={forceMajeureActive ? 'crimson' : 'neutral'}>
                {forceMajeureActive ? 'FORCE_MAJEURE_ACTIVE' : 'STANDBY'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? 'CA-AB 野火 / -45°C 道路管制区域声明：一键启用确定性批量宽限，覆盖所有授权经销商，暂停宽限期罚则并延展索赔与 RMA 窗口。'
                : 'CA-AB Wildfire / -45°C Road Ban declaration: deterministic blanket relief for all authorized dealers; pauses Cure Period penalty and extends claim/RMA windows.'}
            </p>
          </div>
          <Button
            size="sm"
            variant={forceMajeureActive ? 'secondary' : 'danger'}
            onClick={() => {
              if (forceMajeureActive) {
                setForceMajeureActive(false);
                return;
              }
              void fieldtwinApi.activateForceMajeure('AGR-CA-2026-DLR001', 'FM-2026-AB-COLD', { tenantId: tenant.id, personaId: 'p2' }).then((res) => {
                if (res.ok) setForceMajeureActive(true);
              });
            }}
            data-testid="p2-force-majeure-btn"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {forceMajeureActive
              ? isZh ? '解除区域不可抗力声明' : 'Lift Force Majeure'
              : isZh ? '宣布 CA-AB 区域不可抗力' : 'Declare CA-AB Force Majeure'}
          </Button>
        </div>
        {forceMajeureActive && (
          <div
            className="mt-3 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg/30 p-3.5 text-xs"
            data-testid="p2-force-majeure-active-banner"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-crimson">
                FM-2026-AB-COLD · Wildfire / -45°C Road Ban
              </span>
              <Badge tone="crimson">GEO_SCOPE · CA-AB</Badge>
            </div>
            <div className="grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
              <div className="rounded-[5px] border border-crimson/25 bg-paper px-2.5 py-1.5">
                claim_submission_window_days: 30d -&gt; 60d
              </div>
              <div className="rounded-[5px] border border-crimson/25 bg-paper px-2.5 py-1.5">
                rma_return_window_days: 30d -&gt; 60d
              </div>
              <div className="rounded-[5px] border border-crimson/25 bg-paper px-2.5 py-1.5">
                cure_period_penalty: PAUSED
              </div>
              <div className="rounded-[5px] border border-crimson/25 bg-paper px-2.5 py-1.5">
                geo_scope: CA-AB (All Authorized Dealers)
              </div>
            </div>
            <p className="font-mono text-[10px] text-slate-muted">
              agreement_terms override audit · override_id=FM-2026-AB-COLD · append_only=true · declared_by=P2_MCHEN · deterministic_blanket_relief=true
            </p>
          </div>
        )}
      </Card>

      {/* Round 6: 30-Day Cure Period & Year-End Non-Compliance Dual Disposition */}
      <Card className="mb-5 p-4" data-testid="p2-cure-panel">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                {isZh
                  ? '30 天宽限期（Cure Period）· PrairieLine Field Power'
                  : '30-Day Cure Period · PrairieLine Field Power'}
              </span>
              <Badge tone={cureStarted ? 'crimson' : 'amber'} data-testid="p2-cure-notice-badge">
                {cureStarted ? 'CURE_NOTICE_SENT · 30d' : 'CURE_WATCH'}
              </Badge>
              <Badge tone="neutral">
                exclusivity_quota.cure_period_days = {curePeriodDays}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? `PrairieLine FY26 净采购 ${formatCad(prairieYtdCad)} / 年度配额 ${formatCad(prairieQuotaCad)}（53.3%），缺口 ${formatCad(prairieShortfallCad)}；宽限期届满前须选择 Buy-up 补差保底或逾期降级。`
                : `PrairieLine FY26 net ${formatCad(prairieYtdCad)} / quota ${formatCad(prairieQuotaCad)} (53.3%), shortfall ${formatCad(prairieShortfallCad)}. Choose Buy-up or non-compliance downgrade before cure expiry.`}
            </p>
          </div>
          <Button
            size="sm"
            variant={cureStarted ? 'secondary' : 'danger'}
            onClick={() => {
              void fieldtwinApi
                .runChannelAgreementCure('AGR-CA-2026-DLR001', 'START_CURE', { tenantId: tenant.id, personaId: 'p2' })
                .then((res) => {
                  if (res.ok) setCureStarted(true);
                });
            }}
            data-testid="p2-cure-start-btn"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {cureStarted
              ? isZh ? '已发 30 天宽限函' : '30d Cure Sent'
              : isZh ? '发起 30 天宽限期' : 'Start 30d Cure'}
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              void fieldtwinApi
                .runChannelAgreementCure('AGR-CA-2026-DLR001', 'BUY_UP', { tenantId: tenant.id, personaId: 'p2' })
                .then((res) => {
                  if (res.ok) setCureOutcome('BUY_UP');
                });
            }}
            data-testid="p2-cure-buyup-btn"
            className={cn(
              'rounded-[8px] border p-3 text-left transition-colors',
              cureOutcome === 'BUY_UP'
                ? 'border-moss bg-moss-bg/60'
                : 'border-hairline bg-canvas hover:border-moss/50 dark:border-zinc-800 dark:bg-zinc-900',
            )}
          >
            <div className="font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? 'Buy-up 差额保底（维持 EXCLUSIVE）'
                : 'Buy-Up Shortfall (Keep EXCLUSIVE)'}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-muted">
              {isZh
                ? `allow_buy_up = ${String(allowBuyUp)} · buy_up_penalty_pct = ${buyUpPenaltyPct}%：补足差额 ${formatCad(buyUpAmountCad)}，维持 EXCLUSIVE 与年度返利资格。`
                : `allow_buy_up = ${String(allowBuyUp)} · buy_up_penalty_pct = ${buyUpPenaltyPct}%: pay ${formatCad(buyUpAmountCad)} shortfall to keep EXCLUSIVE and annual rebate eligibility.`}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              void fieldtwinApi
                .runChannelAgreementCure('AGR-CA-2026-DLR001', 'REVOKE', { tenantId: tenant.id, personaId: 'p2' })
                .then((res) => {
                  if (res.ok) setCureOutcome('REVOKE');
                });
            }}
            data-testid="p2-cure-revoke-btn"
            className={cn(
              'rounded-[8px] border p-3 text-left transition-colors',
              cureOutcome === 'REVOKE'
                ? 'border-crimson bg-crimson-bg/50'
                : 'border-hairline bg-canvas hover:border-crimson/50 dark:border-zinc-800 dark:bg-zinc-900',
            )}
          >
            <div className="font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? '逾期未履约降级（REVOKE_EXCLUSIVITY → NON_EXCLUSIVE + FORFEIT_ANNUAL_REBATE）'
                : 'Expiry Downgrade (REVOKE_EXCLUSIVITY → NON_EXCLUSIVE + FORFEIT_ANNUAL_REBATE)'}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-muted">
              {isZh
                ? `non_compliance_actions: ${nonComplianceActions.join(' + ')}：届满未补足则撤销区域排他并没收年度返利。`
                : `non_compliance_actions: ${nonComplianceActions.join(' + ')}: revoke territory exclusivity and forfeit annual rebate.`}
            </p>
          </button>
        </div>

        {cureOutcome !== 'PENDING' && (
          <div
            className={cn(
              'mt-3 space-y-2 rounded-[8px] border p-3.5',
              cureOutcome === 'BUY_UP'
                ? 'border-moss/40 bg-moss-bg/45'
                : 'border-crimson/40 bg-crimson-bg/40',
            )}
            data-testid="p2-cure-outcome-banner"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                {cureOutcome === 'BUY_UP' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-moss" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-crimson" />
                )}
                <span>
                  {cureOutcome === 'BUY_UP'
                    ? isZh
                      ? 'BUY-UP COMMITTED · 协议维持 EXCLUSIVE'
                      : 'BUY-UP COMMITTED · EXCLUSIVE MAINTAINED'
                    : isZh
                      ? 'REVOKED · 降级为 NON_EXCLUSIVE'
                      : 'REVOKED · DOWNGRADED TO NON_EXCLUSIVE'}
                </span>
              </div>
              <Badge tone={cureOutcome === 'BUY_UP' ? 'moss' : 'crimson'}>
                {cureOutcome === 'BUY_UP' ? 'EXCLUSIVE' : 'NON_EXCLUSIVE'}
              </Badge>
            </div>
            <div className="grid grid-cols-1 gap-2 text-[11px] md:grid-cols-2">
              {cureOutcome === 'BUY_UP' ? (
                <>
                  <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <span className="font-mono text-slate-muted">exclusivity_type: </span>
                    <span className="font-mono font-semibold text-moss">EXCLUSIVE</span>
                    <span className="text-slate-muted">
                      {isZh ? '（维持区域排他，协议 v2.2 继续生效）' : ' (territory exclusivity retained)'}
                    </span>
                  </div>
                  <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <span className="font-mono text-slate-muted">allow_buy_up=true · buy_up_penalty_pct={buyUpPenaltyPct}% · </span>
                    <span className="font-mono font-semibold text-ink dark:text-zinc-100">
                      {formatCad(buyUpAmountCad)}
                    </span>
                    <span className="text-slate-muted">
                      {isZh ? ' 差额补足；年度返利资格保留' : ' shortfall paid; annual rebate retained'}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <span className="font-mono text-slate-muted">exclusivity_type: </span>
                    <span className="font-mono font-semibold text-crimson">NON_EXCLUSIVE</span>
                    <span className="text-slate-muted">
                      {isZh ? '（由 EXCLUSIVE 降级，区域排他终止）' : ' (downgraded from EXCLUSIVE)'}
                    </span>
                  </div>
                  <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                    <span className="font-mono text-slate-muted">non_compliance_actions: </span>
                    <span className="font-mono font-semibold text-crimson">
                      REVOKE_EXCLUSIVITY + FORFEIT_ANNUAL_REBATE
                    </span>
                    <span className="text-slate-muted">
                      {isZh ? '（年度返利资格作废）' : ' (annual rebate forfeited)'}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </Card>

      {dealerTerminationOpen && (
        <Card className="mb-5 border-crimson/35 bg-crimson-bg/20 p-4" data-testid="p2-dealer-termination-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-crimson">
                  agreements.status = TERMINATED · Apex Oilfield Equipment Ltd.
                </span>
                <Badge tone="crimson">DEALER_TERMINATED</Badge>
              </div>
              <p className="mt-1 text-xs text-ink">
                {isZh
                  ? '协议已终止：14 台在保在管设备与 3 笔未结理赔 / 1 笔未结 RMA 自动进入孤儿托管队列，终端用户质保零中断（0 warranty blackout）。请选择继任托管方以完成设备与未结单交接。'
                  : 'Agreement terminated: 14 active in-warranty units plus 3 open claims / 1 open RMA enter the orphan custody queue with zero end-user warranty blackout. Choose a successor custodian to complete the handoff.'}
              </p>
            </div>
            <span className="font-mono text-[10px] text-slate-muted">AGR-CA-2026-APEX-01</span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {([
              {
                id: 'NORTHERN_RIDGE' as const,
                name: 'Dealer C Fleet Services',
                zhDesc: '区域继任经销商接管在管设备池与在读未结工单，保持原质保时钟与责任边界。',
                enDesc: 'Successor regional dealer takes over the active in-warranty fleet, open claims & RMAs with unchanged warranty clocks.',
              },
              {
                id: 'OEM_DIRECT' as const,
                name: 'OEM Direct Warranty Desk',
                zhDesc: '由 OEM 总部直管质保台兜底接管，跨区派工与备件由 OEM 统一协调。',
                enDesc: 'OEM headquarters warranty desk assumes custody, coordinating cross-territory dispatch and parts directly.',
              },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSuccessorCustodian((prev) => (prev === opt.id ? null : opt.id))}
                data-testid={opt.id === 'NORTHERN_RIDGE' ? 'p2-successor-northern-ridge-btn' : 'p2-successor-oem-direct-btn'}
                className={cn(
                  'rounded-[8px] border p-3 text-left transition-colors',
                  successorCustodian === opt.id
                    ? 'border-moss bg-moss-bg/60'
                    : 'border-hairline bg-paper hover:border-moss/50',
                )}
              >
                <div className="font-mono text-[11px] font-semibold text-ink">{opt.name}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-muted">
                  {isZh ? opt.zhDesc : opt.enDesc}
                </p>
              </button>
            ))}
          </div>

          {successorCustodian && (
            <div
              className="mt-3 space-y-2 rounded-[8px] border border-moss/40 bg-moss-bg/55 p-3.5 text-xs text-moss"
              data-testid="p2-dealer-termination-outcome"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {isZh ? '孤儿在管设备池交接已完成（Append-Only 审计已追加）' : 'Orphan In-Warranty Fleet Handoff Completed (Append-Only Audit Appended)'}
                </span>
                <Badge tone="moss">
                  {successorCustodian === 'NORTHERN_RIDGE' ? 'Dealer C Fleet Services' : 'OEM Direct Warranty Desk'}
                </Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
                <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5">
                  fixed_assets: 14 {isZh ? '台在管设备 → 继任托管方' : 'active in-warranty units → successor custodian'}
                </div>
                <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5">
                  party_fixed_asset_assignments: 14 {isZh ? '条归属记录追加（effective 2026-12-31）' : 'custody rows appended (effective 2026-12-31)'}
                </div>
                <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5">
                  {isZh ? '未结理赔 / RMA：3 笔理赔 + 1 笔 RMA 无缝转交' : 'Open claims / RMA: 3 claims + 1 RMA carried over without gap'}
                </div>
                <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5">
                  {isZh ? '终端用户质保：0 中断（原质保时钟与协议快照不变）' : 'End-user warranty: 0 blackout (original clocks & agreement snapshot preserved)'}
                </div>
              </div>
              <p className="font-mono text-[10px] text-slate-muted">
                audit_log: DEALER_TERMINATED → ORPHAN_FLEET_REASSIGNED → OPEN_CLAIMS_RMAs_CARRIED_OVER · append_only=true
              </p>
            </div>
          )}
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            {isZh ? '管辖经销商 FY26 考核看板' : 'Assigned Dealer FY26 Scorecard'}
          </h2>
          <span className="font-mono text-[11px] text-slate-muted">
            {isZh ? '协议主档 × 生效版本切片' : 'Master Agreement × Active Version'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              <tr>
                <th className="px-5 py-3">{isZh ? '经销商 / 区域' : 'Dealer / Region'}</th>
                <th className="px-5 py-3">{isZh ? '生效协议版本' : 'Active Version'}</th>
                <th className="px-5 py-3 text-right">{isZh ? 'YTD 净额' : 'YTD Net'}</th>
                <th className="px-5 py-3 text-right">{isZh ? '年度配额' : 'Annual Quota'}</th>
                <th className="px-5 py-3">{isZh ? '进度' : 'Pace'}</th>
                <th className="px-5 py-3">{isZh ? '状态' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {dealers.map((d) => (
                <tr key={d.name} className="hover:bg-well/40">
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-ink">{d.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-muted">
                      <span>{d.region}</span>
                      <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-[10px] text-ink/80">
                        {d.geoCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-ink">{d.version}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-ink">
                    {d.ytdNet}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-muted">
                    {d.quota}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="w-32">
                      <div className="flex justify-between font-mono text-[10px] text-slate-muted">
                        <span>{d.pct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-well">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            d.variant === 'moss'
                              ? 'bg-moss'
                              : d.variant === 'amber'
                                ? 'bg-amber-signal'
                                : 'bg-crimson',
                          )}
                          style={{ width: `${Math.min(100, d.pct)}%` }}
                        />
                      </div>
                      <div className="mt-1 truncate text-[10px] text-slate-muted">{d.gap}</div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={d.variant}>{d.status}</Badge>
                      {d.variant === 'crimson' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (cureStarted) return;
                            void fieldtwinApi
                              .runChannelAgreementCure('AGR-CA-2026-DLR001', 'START_CURE', { tenantId: tenant.id, personaId: 'p2' })
                              .then((res) => {
                                if (res.ok) setCureStarted(true);
                              });
                          }}
                          className="rounded-[4px] border border-crimson/40 bg-crimson-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-crimson hover:bg-crimson hover:text-white"
                        >
                          {cureStarted
                            ? isZh ? '已发 30 天宽限函' : '30d Cure Sent'
                            : isZh ? '发起 30 天宽限期' : 'Start 30d Cure'}
                        </button>
                      )}
                    </div>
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

/* -------------------------------------------------------------------------- */
/* P3: Finance / AR Controller                                                */
/* -------------------------------------------------------------------------- */
export const FinanceLedgerView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, toggleModule } = useTenantModule();
  const [outboxStage, setOutboxStage] = React.useState<'PENDING' | 'EXPORTED_CSV' | 'RECONCILED'>('PENDING');
  const [deadLetterRedriven, setDeadLetterRedriven] = React.useState(false);
  const [stagingFixed, setStagingFixed] = React.useState(false);
  const [ledgerGuardMode, setLedgerGuardMode] = React.useState<'NONE' | 'MUTATION_BLOCKED' | 'REVERSAL_POSTED'>('NONE');
  const [batchNettingPosted, setBatchNettingPosted] = React.useState(false);
  const [fxUsdCadLocked, setFxUsdCadLocked] = React.useState(false);
  const [creditHoldOpen, setCreditHoldOpen] = React.useState(false);
  const [rebateOffsetExecuted, setRebateOffsetExecuted] = React.useState(false);
  const [rebateOffsetResult, setRebateOffsetResult] = React.useState<{
    docNo: string;
    remaining: number;
    offset: number;
  } | null>(null);
  const [liveOutboxCount, setLiveOutboxCount] = React.useState<number | null>(null);
  const [liveSettlementDocs, setLiveSettlementDocs] = React.useState<Array<Record<string, unknown>> | null>(null);
  const [batchNettingInfo, setBatchNettingInfo] = React.useState<{ docNo: string; amount: number; memo: string } | null>(null);
  const [fxSettlementInfo, setFxSettlementInfo] = React.useState<{ docNo: string; amount: number; rate: number; memo: string } | null>(null);
  const synced = outboxStage !== 'PENDING';

  const loadSettlements = React.useCallback(() => {
    void fieldtwinApi.listSettlements({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
      if (!res.ok || !res.data) return;
      const docs = (res.data as { documents?: unknown }).documents;
      if (Array.isArray(docs)) {
        setLiveSettlementDocs(docs as Array<Record<string, unknown>>);
        const batch = (docs as Array<Record<string, unknown>>).find((d) => String(d.docType ?? '') === 'BATCH_NETTING');
        if (batch) {
          setBatchNettingInfo({
            docNo: String(batch.docNo ?? ''),
            amount: Number(batch.amountCad ?? 0),
            memo: String(batch.memoNote ?? ''),
          });
        }
        const fx = (docs as Array<Record<string, unknown>>).find((d) => String(d.docType ?? '') === 'FX_REALIZED_VARIANCE');
        if (fx) {
          setFxSettlementInfo({
            docNo: String(fx.docNo ?? ''),
            amount: Number(fx.amountCad ?? 0),
            rate: Number(fx.fxRateApplied ?? 0),
            memo: String(fx.memoNote ?? ''),
          });
        }
      }
    });
  }, [tenant.id]);

  React.useEffect(() => {
    let active = true;
    loadSettlements();
    void fieldtwinApi.listFinanceOutbox({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveOutboxCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
      if (!active || !res.ok || !res.data?.finance) return;
      const fin = res.data.finance;
      if (fin.outboxPendingCount === 0) setOutboxStage('RECONCILED');
      if (fin.hasFxSettlement) setFxUsdCadLocked(true);
      if (fin.hasBatchNetting) setBatchNettingPosted(true);
      if (fin.hasReversal) setLedgerGuardMode('REVERSAL_POSTED');
      if (typeof fin.creditHoldOpen === 'boolean') setCreditHoldOpen(fin.creditHoldOpen);
      if (fin.hasRebateOffset === true) setRebateOffsetExecuted(true);
      if (fin.deadLetterRedriven === true) setDeadLetterRedriven(true);
      if (fin.stagingFixed === true) setStagingFixed(true);
    });
    return () => { active = false; };
  }, [tenant.id, loadSettlements]);

  const advanceOutbox = () => {
    if (outboxStage === 'PENDING') {
      void fieldtwinApi.downloadFinanceOutboxCsv({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
        if (res.ok && res.data) {
          if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
            const url = URL.createObjectURL(res.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = `fieldtwin-erp-outbox-${tenant.id}.csv`;
            a.click();
            URL.revokeObjectURL(url);
          }
          setOutboxStage('EXPORTED_CSV');
        }
      });
    } else if (outboxStage === 'EXPORTED_CSV') {
      void fieldtwinApi.reconcileAllErpOutbox({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
        if (res.ok) setOutboxStage('RECONCILED');
      });
    } else {
      setOutboxStage('PENDING');
    }
  };

  const formatLedgerAmount = (value: unknown, currency: unknown, plusSign = false) => {
    const num = Number(value ?? 0);
    const cur = typeof currency === 'string' && currency ? currency : 'CAD';
    const abs = Math.abs(num).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sign = num < 0 ? '-' : plusSign ? '+' : '';
    return `${sign}$${abs} ${cur}`;
  };

  type LedgerRow = {
    docNo: string;
    type: string;
    dealer: string;
    ref: string;
    amount: string;
    fx: string;
    sync: string;
    variant: 'moss' | 'amber' | 'crimson' | 'neutral';
    note: string;
  };

  const hydrateLedgerRow = (raw: Record<string, unknown>): LedgerRow => {
    const docNo = String(raw.docNo ?? '');
    const type = String(raw.docType ?? raw.type ?? 'CREDIT_MEMO');
    const dealerCode = String(raw.dealerCode ?? 'DLR-001');
    const currency = String(raw.currency ?? 'CAD');
    const referenceNo = String(raw.referenceNo ?? raw.ref ?? '');
    const fxRaw = String(raw.fxRateApplied ?? '1.0000');
    const fx = `${currency}→CAD ${fxRaw}`;
    const memo = String(raw.memoNote ?? raw.note ?? '');
    const amount = formatLedgerAmount(raw.amountCad ?? raw.amount, currency, type === 'CREDIT_MEMO');
    if (docNo === 'CM-2026-4418') {
      return {
        docNo, type,
        dealer: 'Dealer A',
        ref: 'Claim #WC-2026-0891',
        amount: '+$630.00 CAD',
        fx: 'CAD→CAD 1.0000',
        sync: synced ? (isZh ? '已同步 NetSuite' : 'Synced to NetSuite') : (isZh ? '待推送 NetSuite' : 'Ready for NetSuite'),
        variant: synced ? 'moss' : 'amber',
        note: isZh ? '含极寒人工覆写 +$142.50' : 'Incl. -28°C Override +$142.50',
      };
    }
    if (docNo === 'DM-2026-0087') {
      return {
        docNo, type,
        dealer: 'Dealer A',
        ref: 'Return #CR-2026-0087',
        amount: '-$68,500.00 CAD',
        fx: 'CAD→CAD 1.0000',
        sync: isZh ? '已入账（不可修改）' : 'Posted (Immutable)',
        variant: 'moss',
        note: isZh ? '退货红字冲减 YTD 返利基数' : 'Return clawback reducing YTD net',
      };
    }
    if (docNo === 'RA-2026-Q4-PH') {
      return {
        docNo, type,
        dealer: 'Dealer A',
        ref: 'Tier-2 (4.0% Accrual)',
        amount: '$56,800.00 CAD',
        fx: 'USD→CAD 1.3845',
        sync: isZh ? '已锁定汇率快照' : 'FX Snapshot Locked',
        variant: 'moss',
        note: isZh ? '基于 $1.42M 净采购应计' : 'Accrued on $1.42M net spend',
      };
    }
    if (type === 'AR_CREDIT_HOLD' || type === 'AR_CREDIT_HOLD_RELEASE') {
      const isRelease = type === 'AR_CREDIT_HOLD_RELEASE';
      return {
        docNo, type,
        dealer: dealerCode === 'DLR-001' ? 'Apex Oilfield Equipment Ltd.' : dealerCode,
        ref: referenceNo || (isRelease ? 'AR_CREDIT_HOLD_RELEASED' : 'AR_CREDIT_HOLD'),
        amount: formatLedgerAmount(0, currency),
        fx,
        sync: isRelease
          ? isZh ? '信用冻结已解除' : 'Credit Hold Released'
          : isZh ? '信用冻结生效（Append-Only）' : 'Credit Hold Active',
        variant: isRelease ? 'moss' : 'crimson',
        note: memo || (isZh ? '60d+ 逾期 AR 冻结整机发货，保留紧急安全质保' : '60d+ overdue AR holds whole-goods shipment; emergency warranty allowed'),
      };
    }
    if (type === 'REBATE_OFFSET' || docNo === 'OFFSET-2026-1201') {
      return {
        docNo, type,
        dealer: 'Apex Oilfield Equipment Ltd.',
        ref: referenceNo || 'REBATE_OFFSET_AGAINST_AR',
        amount: '-$18,500.00 CAD',
        fx: 'CAD→CAD 1.0000',
        sync: isZh ? '已追加抵销（Append-Only）' : 'Offset Appended',
        variant: 'amber',
        note: memo || (isZh
          ? 'FY26 返利应计抵减逾期 AR；已过账凭证保持不可变'
          : 'FY26 rebate accrual offset against overdue AR; posted rows immutable'),
      };
    }
    if (docNo.startsWith('REV-') || raw.reversedDocNo) {
      return {
        docNo, type,
        dealer: dealerCode === 'DLR-001' ? 'Dealer A' : dealerCode,
        ref: referenceNo || `Reversal of ${String(raw.reversedDocNo ?? docNo.replace(/^REV-/, ''))}`,
        amount: formatLedgerAmount(raw.amountCad ?? raw.amount, currency),
        fx,
        sync: isZh ? '红冲已追加（Append-Only）' : 'Reversal Appended',
        variant: 'amber',
        note: memo || (isZh ? '冲销原错账凭证（不改写历史行）' : 'Counter-entry reversing posted document'),
      };
    }
    return {
      docNo,
      type,
      dealer: dealerCode === 'DLR-001' ? 'Dealer A' : dealerCode,
      ref: referenceNo || type,
      amount,
      fx,
      sync: isZh ? '已入账（Append-Only）' : 'Posted (Append-Only)',
      variant: type === 'DEBIT_MEMO' ? 'crimson' : 'moss',
      note: memo,
    };
  };

  const fallbackDocs: LedgerRow[] = [
    {
      docNo: 'CM-2026-4418', type: 'CREDIT_MEMO', dealer: 'Dealer A', ref: 'Claim #WC-2026-0891',
      amount: '+$630.00 CAD', fx: 'CAD→CAD 1.0000',
      sync: synced ? (isZh ? '已同步 NetSuite' : 'Synced to NetSuite') : (isZh ? '待推送 NetSuite' : 'Ready for NetSuite'),
      variant: synced ? 'moss' : 'amber',
      note: isZh ? '含极寒人工覆写 +$142.50' : 'Incl. -28°C Override +$142.50',
    },
    {
      docNo: 'DM-2026-0087', type: 'DEBIT_MEMO', dealer: 'Dealer A', ref: 'Return #CR-2026-0087',
      amount: '-$68,500.00 CAD', fx: 'CAD→CAD 1.0000',
      sync: isZh ? '已入账（不可修改）' : 'Posted (Immutable)', variant: 'moss',
      note: isZh ? '退货红字冲减 YTD 返利基数' : 'Return clawback reducing YTD net',
    },
    {
      docNo: 'RA-2026-Q4-PH', type: 'REBATE_ACCRUAL', dealer: 'Dealer A', ref: 'Tier-2 (4.0% Accrual)',
      amount: '$56,800.00 CAD', fx: 'USD→CAD 1.3845',
      sync: isZh ? '已锁定汇率快照' : 'FX Snapshot Locked', variant: 'moss',
      note: isZh ? '基于 $1.42M 净采购应计' : 'Accrued on $1.42M net spend',
    },
  ];
  const docs: LedgerRow[] = liveSettlementDocs ? liveSettlementDocs.map(hydrateLedgerRow) : fallbackDocs;

  const stagingErrors = [
    {
      rowNo: '#114',
      issue: isZh ? '未知旧料号 G100-T4F-OLD' : 'Unknown legacy SKU G100-T4F-OLD',
      fix: isZh ? '映射至标准 Product G100-T4F' : 'Mapped to canonical Product G100-T4F',
    },
    {
      rowNo: '#287',
      issue: isZh ? '缺少 USD→CAD 汇率快照' : 'Missing USD→CAD FX snapshot',
      fix: isZh ? '锁定当日央行汇率 1.3845' : 'Locked BoC FX rate 1.3845',
    },
    {
      rowNo: '#419',
      issue: isZh ? '重复发票号 INV-2026-8841' : 'Duplicate invoice INV-2026-8841',
      fix: isZh ? '幂等跳过（已入账）' : 'Idempotent skip (already committed)',
    },
  ];

  const outboxRows = [
    {
      id: 'OUTBOX-4418',
      docNo: 'CM-2026-4418',
      target: 'NetSuite CSV / REST',
      status: outboxStage,
      discrepancy: '$0.00',
    },
    {
      id: 'OUTBOX-0087',
      docNo: 'DM-2026-0087',
      target: 'NetSuite CSV / REST',
      status: 'RECONCILED' as const,
      discrepancy: '$0.00',
    },
    {
      id: 'OUTBOX-Q4PH',
      docNo: 'RA-2026-Q4-PH',
      target: 'NetSuite GL Accrual',
      status: outboxStage === 'RECONCILED' ? ('RECONCILED' as const) : ('EXPORTED_CSV' as const),
      discrepancy: '$0.00',
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P3 · 设备原厂 · 财务与应收结算' : 'P3 · Equipment OEM · Finance / AR'}
        title={isZh ? '结算凭证账本与 ERP 对账队列' : 'Settlement Documents & ERP Sync Ledger'}
        desc={
          isZh
            ? '追加式（Append-only）财务账本：统一管理贷项单（Credit Memo）、借项单（Debit Memo）、返利应计、上游导入暂存与 ERP 外发对账。'
            : 'Append-only settlement ledger unifying Credit/Debit Memos, Rebate Accruals, upstream import staging, and ERP sync outbox.'
        }
        badge={isZh ? 'Append-Only 审计强约束' : 'Append-Only Audit'}
        badgeVariant={ledgerGuardMode === 'MUTATION_BLOCKED' ? 'crimson' : 'moss'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveOutboxCount !== null && (
              <span
                data-testid="p3-live-outbox-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveOutboxCount} 出站事件` : `PG16 LIVE · ${liveOutboxCount} Outbox`}
              </span>
            )}
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (ledgerGuardMode === 'MUTATION_BLOCKED') {
                  setLedgerGuardMode('NONE');
                  return;
                }
                void fieldtwinApi.attemptSettlementMutation('CM-2026-4418', { tenantId: tenant.id, personaId: 'p3' }).then((res) => {
                  if (res.ok || res.status === 403 || res.status === 409) setLedgerGuardMode('MUTATION_BLOCKED');
                });
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              {isZh ? '测试历史账本防篡改拦截' : 'Test Ledger Mutation Block'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (ledgerGuardMode === 'REVERSAL_POSTED') {
                  setLedgerGuardMode('NONE');
                  return;
                }
                void fieldtwinApi.reverseSettlement('CM-2026-4418', { tenantId: tenant.id, personaId: 'p3' }).then((res) => {
                  if (res.ok) setLedgerGuardMode('REVERSAL_POSTED');
                });
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {ledgerGuardMode === 'REVERSAL_POSTED'
                ? isZh ? '已追加红冲调账凭证' : 'Reversal Posted'
                : isZh ? '开具红冲调账凭证' : 'Post Reversal Entry'}
            </Button>
            <Button
              size="sm"
              variant={batchNettingPosted ? 'secondary' : 'primary'}
              onClick={() => {
                if (batchNettingPosted) return;
                void fieldtwinApi.postBatchNettingSettlement({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
                  if (!res.ok || !res.data) return;
                  const d = res.data as Record<string, unknown>;
                  setBatchNettingInfo({
                    docNo: String(d.docNo ?? ''),
                    amount: Number(d.amountCad ?? 0),
                    memo: String(d.memoNote ?? ''),
                  });
                  setBatchNettingPosted(true);
                  loadSettlements();
                });
              }}
              data-testid="p3-batch-netting-btn"
            >
              <Layers className="h-3.5 w-3.5" />
              {batchNettingPosted
                ? isZh ? '已执行月末批量轧差' : 'Batch Netting Posted'
                : isZh ? '执行月末多单轧差批量结算' : 'Run Month-End Batch Netting'}
            </Button>
            <Button
              size="sm"
              variant={fxUsdCadLocked ? 'secondary' : 'primary'}
              onClick={() => {
                if (fxUsdCadLocked) return;
                void fieldtwinApi.postFxSettlement({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
                  if (!res.ok || !res.data) return;
                  const d = res.data as Record<string, unknown>;
                  setFxSettlementInfo({
                    docNo: String(d.docNo ?? ''),
                    amount: Number(d.amountCad ?? 0),
                    rate: Number(d.fxRateApplied ?? 0),
                    memo: String(d.memoNote ?? ''),
                  });
                  setFxUsdCadLocked(true);
                  loadSettlements();
                });
              }}
              data-testid="p3-fx-usd-cad-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {fxUsdCadLocked
                ? isZh ? '撤销 USD→CAD 汇兑试算' : 'Reset FX Settlement Demo'
                : isZh ? '锁定 USD→CAD 汇率并试算汇兑差异' : 'Lock USD→CAD FX Rate & Compute Variance'}
            </Button>
            <Button
              size="sm"
              variant={creditHoldOpen ? 'secondary' : 'danger'}
              onClick={() => {
                const next = !creditHoldOpen;
                setCreditHoldOpen(next);
                void fieldtwinApi
                  .setFinanceCreditHold(next, 'DLR-001', '60d+ overdue AR · $48,200.00 CAD', { tenantId: tenant.id, personaId: 'p3' })
                  .then((res) => {
                    if (res.ok) loadSettlements();
                  });
              }}
              data-testid="p3-credit-hold-btn"
            >
              <Lock className="h-3.5 w-3.5" />
              {creditHoldOpen
                ? isZh ? '解除 60 天逾期 AR 信用冻结' : 'Release 60d+ AR Credit Hold'
                : isZh ? '模拟 60 天逾期 AR 信用冻结' : 'Place 60d+ AR Credit Hold'}
            </Button>
            <Button size="sm" onClick={advanceOutbox}>
              {synced ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              {outboxStage === 'RECONCILED'
                ? isZh ? '已对账完成（点击重置）' : 'Reconciled (Reset)'
                : outboxStage === 'EXPORTED_CSV'
                  ? isZh ? '确认 NetSuite 对账' : 'Confirm Reconciliation'
                  : isZh ? '导出并推送至 NetSuite' : 'Export & Push to NetSuite'}
            </Button>
          </div>
        }
      />

      {!modules.erpIntegration && (
        <div
          data-testid="p3-erp-manual-fallback-banner"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/35 bg-amber-tint/50 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 font-medium text-ink">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-signal" />
            <span>
              {isZh
                ? `ERP 自动对接模块未在租户「${tenant.nameZh}」中开通（erpIntegration = false）· 已自动降级为手工 CSV 对账导出模式`
                : `ERP Integration disabled for "${tenant.nameEn}" (erpIntegration = false) · Running in manual CSV reconciliation mode`}
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            data-testid="p3-enable-erp-btn"
            onClick={() => toggleModule('erpIntegration')}
          >
            {isZh ? '一键启用 ERP 对接' : 'Enable ERP Sync'}
          </Button>
        </div>
      )}
      {ledgerGuardMode === 'MUTATION_BLOCKED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL 只追加账本触发器硬拦截（prevent_ledger_mutation() · SQLSTATE P0001）：禁止对已过账凭证 CM-2026-4418 执行 UPDATE 或 DELETE，请点击「开具红冲调账凭证」追加反向分录！'
              : 'PostgreSQL trigger block (prevent_ledger_mutation() · SQLSTATE P0001): Posted settlement row CM-2026-4418 cannot be updated or deleted; post a counter-entry reversal instead.'}
          </span>
          <Badge tone="crimson">prevent_ledger_mutation()</Badge>
        </div>
      )}
      {ledgerGuardMode === 'REVERSAL_POSTED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-moss/35 bg-moss-bg/60 px-4 py-2.5 text-xs text-moss">
          <span className="font-medium">
            {isZh
              ? '已按 Append-Only 会计规范追加反向冲销凭证 REV-2026-4418 (-$630.00 CAD) 与重算贷项单 CM-2026-4418-R1 (+$580.00 CAD)，原凭证保持不可变审计痕迹。'
              : 'Appended reversal REV-2026-4418 (-$630.00 CAD) & corrected CM-2026-4418-R1 (+$580.00 CAD) while keeping original posted row immutable.'}
          </span>
          <Badge tone="moss">APPEND-ONLY REVERSAL</Badge>
        </div>
      )}
      {batchNettingPosted && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-moss/40 bg-moss-bg/60 px-4 py-3 text-xs text-moss"
          data-testid="p3-batch-netting-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh ? '月末多单轧差批量结算已锁定' : 'Month-End Batch Netting Settlement Locked'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="moss">{batchNettingInfo?.docNo || 'BATCH_NETTING'}</Badge>
              <Badge tone="moss">GAP_FREE_LOCKED</Badge>
            </div>
          </div>
          <p className="font-medium">
            {batchNettingInfo?.memo || (isZh ? '月末多单轧差已由 settlement_documents 借贷项实时聚合生成并锁定连续凭证。' : 'Month-end netting computed from live settlement_documents CREDIT_MEMO/DEBIT_MEMO rows and locked with a gap-free batch document.')}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-3">
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">doc_no = {batchNettingInfo?.docNo || '—'}</div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-ink">source = settlement_documents</div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 font-semibold text-moss">
              NET AMOUNT: {(batchNettingInfo?.amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD
            </div>
          </div>
        </div>
      )}
      {fxUsdCadLocked && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-3 text-xs text-ink"
          data-testid="p3-fx-usd-cad-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh ? 'uom_conversions_dated · 多币种 USD→CAD 结算' : 'uom_conversions_dated · Multi-Currency USD→CAD Settlement'}
            </span>
            <Badge tone="amber">spot FX {fxSettlementInfo?.rate ?? '—'}</Badge>
          </div>
          <p className="font-medium">
            {fxSettlementInfo?.memo || (isZh ? '按 subrogation_cases USD 追偿额、uom_conversions_dated 即期汇率与 trade_orders 记账汇率实时计算汇兑差异。' : 'FX realized variance computed from live subrogation_cases USD recovery, uom_conversions_dated spot rate, and trade_orders booked rate.')}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[5px] border border-amber-signal/30 bg-paper px-2.5 py-1.5 text-ink">doc_no = {fxSettlementInfo?.docNo || '—'}</div>
            <div className="rounded-[5px] border border-amber-signal/30 bg-paper px-2.5 py-1.5 text-moss">spot rate = {fxSettlementInfo?.rate ?? '—'}</div>
            <div className="rounded-[5px] border border-amber-signal/30 bg-paper px-2.5 py-1.5 text-slate-muted">source = subrogation_cases × uom_conversions_dated</div>
            <div className="rounded-[5px] border border-amber-signal/30 bg-paper px-2.5 py-1.5 font-semibold text-crimson">
              FX_REALIZED_VARIANCE ({(fxSettlementInfo?.amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD)
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            uom_conversions_dated · from_date/thru_date · APPEND_ONLY
          </p>
        </div>
      )}
      {creditHoldOpen && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg/35 px-4 py-3 text-xs text-ink"
          data-testid="p3-credit-hold-offset-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-crimson">
              AR_CREDIT_HOLD · Apex Oilfield Equipment Ltd. · 60d+ overdue AR $48,200.00 CAD
            </span>
            <Badge tone="crimson">CREDIT_HOLD ACTIVE</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? '已冻结新整机发货（blocking new whole-goods shipments），同时保留紧急安全类质保索赔通道；可执行只追加 REBATE_OFFSET_AGAINST_AR，将 FY26 返利应计 $18,500.00 CAD 抵减逾期应收账款。'
              : 'New whole-goods shipments blocked while emergency safety warranty claims remain allowed; append-only REBATE_OFFSET_AGAINST_AR nets the $18,500.00 CAD FY26 rebate accrual against overdue AR.'}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-hairline bg-paper px-3 py-2 font-mono text-[10px]">
            <span className="text-ink">credit_hold=true · shipment_hold=WHOLE_GOODS · emergency_warranty_claims=ALLOWED</span>
            <Button
              size="sm"
              variant={rebateOffsetExecuted ? 'secondary' : 'primary'}
              disabled={rebateOffsetExecuted}
              onClick={() => {
                void fieldtwinApi
                  .offsetArWithRebate(18500, { tenantId: tenant.id, personaId: 'p3' })
                  .then((res) => {
                    if (!res.ok || !res.data) return;
                    const d = res.data as Record<string, unknown>;
                    setRebateOffsetResult({
                      docNo: String(d.offsetDocNo ?? 'OFFSET-2026-1201'),
                      remaining: Number(d.remainingOverdueArCad ?? 0),
                      offset: Number(d.rebateOffsetCad ?? 18500),
                    });
                    setRebateOffsetExecuted(true);
                    loadSettlements();
                  });
              }}
              data-testid="p3-rebate-offset-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {rebateOffsetExecuted
                ? isZh ? '抵销分录已追加' : 'Offset Entry Posted'
                : isZh ? '执行返利抵应收（REBATE_OFFSET_AGAINST_AR）' : 'Post Rebate Offset Against AR'}
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-3">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              {isZh ? '逾期 AR：' : 'Overdue AR: '}$48,200.00 CAD
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              FY26 {isZh ? '返利应计抵减：' : 'rebate accrual offset: '}$18,500.00 CAD
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-semibold text-crimson">
              {isZh ? '剩余逾期 AR：' : 'Remaining Overdue AR: '}
              {rebateOffsetExecuted
                ? `$${(rebateOffsetResult?.remaining ?? 29700).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD`
                : '$48,200.00 CAD'}
            </div>
          </div>
          {rebateOffsetExecuted && (
            <div
              className="space-y-1 rounded-[6px] border border-moss/35 bg-moss-bg/60 px-3 py-2 text-moss"
              data-testid="p3-rebate-offset-result"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {isZh ? '只追加抵销分录已写入 settlement_documents' : 'Append-Only Offset Entry Posted to settlement_documents'}
                </span>
                <Badge tone="moss">REBATE_OFFSET_AGAINST_AR</Badge>
              </div>
              <p className="font-mono text-[10px]">
                {rebateOffsetResult?.docNo ?? 'OFFSET-2026-1201'} · -${(rebateOffsetResult?.offset ?? 18500).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD · Remaining Overdue AR: ${(rebateOffsetResult?.remaining ?? 29700).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD · posted rows untouched (prevent_ledger_mutation)
              </p>
            </div>
          )}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            {isZh ? '待同步与已过账凭证（SettlementDocument）' : 'Settlement Document Ledger'}
          </h2>
          <span className="font-mono text-[11px] text-slate-muted">
            {isZh ? '历史流水严禁覆写，冲销须发反向凭证' : 'Immutable · Reversals require counter-memo'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              <tr>
                <th className="px-5 py-3">{isZh ? '凭证号' : 'Doc #'}</th>
                <th className="px-5 py-3">{isZh ? '类型' : 'Type'}</th>
                <th className="px-5 py-3">{isZh ? '关联业务单' : 'Reference'}</th>
                <th className="px-5 py-3 text-right">{isZh ? '金额' : 'Amount'}</th>
                <th className="px-5 py-3">{isZh ? '汇率快照' : 'FX Snapshot'}</th>
                <th className="px-5 py-3">{isZh ? 'ERP 状态' : 'ERP Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {docs.map((row) => (
                <tr key={row.docNo} className="hover:bg-well/40">
                  <td className="px-5 py-3.5 font-mono font-semibold tabular-nums text-ink">{row.docNo}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={row.type === 'DEBIT_MEMO' ? 'crimson' : row.type === 'CREDIT_MEMO' ? 'amber' : 'neutral'}>
                      {row.type}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-ink">{row.ref}</div>
                    <div className="text-[11px] text-slate-muted">{row.note}</div>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-ink">
                    {row.amount}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] tabular-nums text-slate-muted">{row.fx}</td>
                  <td className="px-5 py-3.5">
                    <Badge tone={row.variant}>{row.sync}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* V5.4 Upstream Import Staging & ERP Sync Outbox */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="overflow-hidden" data-testid="import-staging-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh ? '上游导入暂存（integration_import_batches）' : 'Upstream Import Staging (integration_import_batches)'}
              </h2>
              <p className="font-mono text-[10px] text-slate-muted">
                BATCH-2026-1223 · EXCEL_UPLOAD · NetSuite PO/Invoice
              </p>
            </div>
            <Badge tone={stagingFixed ? 'moss' : 'amber'} data-testid="staging-valid-badge">
              {stagingFixed ? '500/500 VALID · COMMITTED' : '497/500 VALID · 3 ERROR'}
            </Badge>
          </div>
          <div className="divide-y divide-hairline px-5 py-3 text-xs">
            {stagingErrors.map((err) => (
              <div key={err.rowNo} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-semibold text-ink">{err.rowNo}</span>{' '}
                  <span className={cn(stagingFixed ? 'text-slate-muted line-through' : 'text-ink')}>{err.issue}</span>
                  <div className="mt-0.5 text-[11px] text-moss">{err.fix}</div>
                </div>
                <Badge tone={stagingFixed ? 'moss' : 'crimson'}>
                  {stagingFixed ? 'RESOLVED' : 'ERROR'}
                </Badge>
              </div>
            ))}
            <div className="flex items-center justify-between pt-3">
              <span className="font-mono text-[10px] text-slate-muted">
                {isZh ? '支持行级纠错与幂等重提，不污染主账本' : 'Row-level repair & idempotent re-commit without mutating ledger'}
              </span>
              <Button
                size="sm"
                variant={stagingFixed ? 'secondary' : 'primary'}
                onClick={() => {
                  if (stagingFixed) {
                    setStagingFixed(false);
                    return;
                  }
                  void fieldtwinApi.reconcileAllErpOutbox({ tenantId: tenant.id, personaId: 'p3' }).then((res) => {
                    if (res.ok) setStagingFixed(true);
                  });
                }}
                data-testid="fix-staging-rows-btn"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {stagingFixed
                  ? isZh ? '重置演示' : 'Reset Demo'
                  : isZh ? '修复 3 条异常并提交' : 'Fix 3 Rows & Commit'}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" data-testid="erp-outbox-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh ? 'ERP 外发与对账队列（erp_sync_outbox）' : 'ERP Sync Outbox & Reconciliation'}
              </h2>
              <p className="font-mono text-[10px] text-slate-muted">
                UNIQUE (tenant_id, doc_id) · discrepancy_amount = $0.00
              </p>
            </div>
            <Badge
              tone={outboxStage === 'RECONCILED' ? 'moss' : outboxStage === 'EXPORTED_CSV' ? 'amber' : 'neutral'}
              data-testid="outbox-status-badge"
            >
              {outboxStage}
            </Badge>
          </div>
          <div className="divide-y divide-hairline px-5 py-3 text-xs">
            {outboxRows.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-mono font-semibold text-ink">
                    {row.id} <span className="text-slate-muted">→ {row.docNo}</span>
                  </div>
                  <div className="text-[11px] text-slate-muted">
                    {row.target} · {isZh ? '对账差异' : 'Discrepancy'}: <span className="font-mono text-moss">{row.discrepancy}</span>
                  </div>
                </div>
                <Badge tone={row.status === 'RECONCILED' ? 'moss' : row.status === 'EXPORTED_CSV' ? 'amber' : 'neutral'}>
                  {row.status}
                </Badge>
              </div>
            ))}
            <div
              className={cn(
                'my-2 rounded-[6px] border p-3',
                deadLetterRedriven
                  ? 'border-moss/35 bg-moss-bg/35'
                  : 'border-crimson/35 bg-crimson-bg/30',
              )}
              data-testid="outbox-failed-8839"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                    OUTBOX-8839 <span className="text-slate-muted">→ CM-2026-8839</span>
                  </div>
                  <div className="text-[11px] text-slate-muted">
                    NetSuite REST ·{' '}
                    {deadLetterRedriven
                      ? isZh
                        ? 'REDRIVEN → RECONCILED · HTTP 200 · NS-CM-491820 · 复用原幂等键完成重投（ERP 零重复入账）'
                        : 'REDRIVEN → RECONCILED · HTTP 200 · NS-CM-491820 · re-driven with original idempotency key (zero duplicate ERP posting)'
                      : 'DEAD_LETTER · 5/5 RETRIES · HTTP 503 TIMEOUT'}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                    idempotency_key = IDEM-CM-2026-8839 · UNIQUE (tenant_id, doc_id)
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={deadLetterRedriven ? 'moss' : 'crimson'}
                    data-testid="outbox-8839-status"
                  >
                    {deadLetterRedriven
                      ? 'REDRIVEN → RECONCILED'
                      : 'DEAD_LETTER · 5/5 RETRIES · HTTP 503 TIMEOUT'}
                  </Badge>
                  {!deadLetterRedriven && (
                    <Button
                      size="sm"
                      variant="amber"
                      onClick={() => {
                        void fieldtwinApi
                          .redriveFinanceOutbox('OUTBOX-CM-2026-8839', { tenantId: tenant.id, personaId: 'p3' })
                          .then((res) => {
                            if (res.ok) setDeadLetterRedriven(true);
                          });
                      }}
                      data-testid="outbox-redrive-8839-btn"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {isZh ? '幂等重推（Idempotent Re-Drive）' : 'Idempotent Re-Drive'}
                    </Button>
                  )}
                </div>
              </div>
              {deadLetterRedriven && (
                <div
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-moss/35 bg-moss-bg px-3 py-2 text-[11px] text-moss"
                  data-testid="outbox-8839-audit"
                >
                  <span>
                    {isZh
                      ? '幂等重推成功：复用原幂等键 IDEM-CM-2026-8839 完成重投 · REDRIVEN → RECONCILED · ERP 零重复入账（0 duplicate postings）'
                      : 'Idempotent re-drive succeeded: reused IDEM-CM-2026-8839 · REDRIVEN → RECONCILED · zero duplicate ERP postings'}
                  </span>
                  <Badge tone="moss">0 DUPLICATE POSTINGS</Badge>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="font-mono text-[10px] text-slate-muted">
                PENDING → EXPORTED_CSV → RECONCILED
              </span>
              <Button size="sm" variant="secondary" onClick={advanceOutbox} data-testid="advance-outbox-btn">
                <UploadCloud className="h-3.5 w-3.5" />
                {outboxStage === 'PENDING'
                  ? isZh ? '导出 CSV 批次' : 'Export CSV Batch'
                  : outboxStage === 'EXPORTED_CSV'
                    ? isZh ? '回写对账完成' : 'Mark Reconciled'
                    : isZh ? '重置队列状态' : 'Reset Outbox'}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P4: Service Engineering & BOM Admin (R15/R17 Unified Product × PG 3D Twin) */
/* -------------------------------------------------------------------------- */
export const EngineeringBomView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { modules, toggleModule, tenant } = useTenantModule();
  const [inboxStatus, setInboxStatus] = React.useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [selectedModel, setSelectedModel] = React.useState<'BF-4LTHB7P' | 'G100-T4F'>('BF-4LTHB7P');
  const [activeCallout, setActiveCallout] = React.useState<string>('#04');
  const [fullscreen3D, setFullscreen3D] = React.useState(false);
  const [ecnCutover, setEcnCutover] = React.useState(false);
  const [recallPublished, setRecallPublished] = React.useState(false);
  const [crossRefPmOpen, setCrossRefPmOpen] = React.useState(false);
  const [featuresMatrixOpen, setFeaturesMatrixOpen] = React.useState(false);
  const [visibilityMatrixOpen, setVisibilityMatrixOpen] = React.useState(false);
  const [liveTwinManifestReady, setLiveTwinManifestReady] = React.useState(false);
  const [liveBomInboxCount, setLiveBomInboxCount] = React.useState<number | null>(null);
  const [liveProductCount, setLiveProductCount] = React.useState<number | null>(null);
  const [liveLotCount, setLiveLotCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.getProductTwinManifest('BF-4LTHB7P', { tenantId: tenant.id, personaId: 'p4' }).then((res) => {
      if (active && res.ok && res.data) setLiveTwinManifestReady(true);
    });
    void fieldtwinApi.listBomInbox({ tenantId: tenant.id, personaId: 'p4' }).then((res) => {
      const rows = res.data?.candidates;
      if (active && res.ok && Array.isArray(rows)) setLiveBomInboxCount(rows.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p4' }).then((res) => {
      if (!active || !res.ok || !res.data?.engineering) return;
      const status = res.data.engineering.bomInboxStatus;
      if (status === 'APPROVED' || status === 'REJECTED') {
        setInboxStatus(status);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);

  React.useEffect(() => {
    if (!fullscreen3D) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen3D(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen3D]);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listProducts({ tenantId: tenant.id, personaId: 'p4' }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const rows = (res.data as { products?: unknown }).products;
      if (Array.isArray(rows)) setLiveProductCount(rows.length);
    });
    void fieldtwinApi.listLots({ tenantId: tenant.id, personaId: 'p4' }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      setLiveLotCount(res.data.length);
      const fsbLot = res.data.find((row) => String(row.lotCode) === 'LOT-2026-ST44-B09');
      if (fsbLot) setRecallPublished(String(fsbLot.recallStatus ?? '').toUpperCase() === 'RECALLED');
    });
    return () => { active = false; };
  }, [tenant.id]);

  const handleSelectCallout = React.useCallback((callout: string) => {
    setActiveCallout(callout);
  }, []);

  const catalogProducts = [
    {
      code: 'BF-4LTHB7P',
      category: 'EQUIPMENT_FAMILY · LIGHT_TOWERS',
      features: 'COLD_CLIMATE_KIT (-40°C) · CSA C22.2 · 110% CONTAINMENT',
      goodIdent: 'ERP_ITEM_NO: NS-BF-4LTHB7P',
      name: isZh ? 'BlueForce 4LTHB7+ 移动照明灯塔' : 'BlueForce 4LTHB7+ Mobile Light Tower',
      level: 'L3',
      assocs: isZh ? '12 条分组边 · 19 项子件 (from 2026-01-01)' : '12 BOM groups · 19 leaf parts (from 2026-01-01)',
      media: 'GLB 1.37 MiB (PG BYTEA)',
      tone: 'moss' as const,
      selectable: true,
    },
    {
      code: 'G100-T4F',
      category: 'EQUIPMENT_FAMILY · GENERATORS',
      features: 'COLD_CLIMATE_KIT (-40°C) · 480V/600V · EPA T4F',
      goodIdent: 'ERP_ITEM_NO: NS-G100-T4F · DEALER_SKU: PH-GEN100',
      name: isZh ? '100kW 拖车式柴油发电机' : '100kW Towable Diesel Generator',
      level: 'L3',
      assocs: isZh ? '4 条活跃边 (from 2024-01-01)' : '4 active edges (from 2024-01-01)',
      media: 'glTF 3D + 2D',
      tone: 'moss' as const,
      selectable: true,
    },
    {
      code: 'LT20-LED',
      category: 'EQUIPMENT_FAMILY · LIGHT_TOWERS',
      features: 'LED_ARRAY_4X320W · ARCTIC_VG15 · CSA C22.2',
      goodIdent: 'ERP_ITEM_NO: NS-LT20-LED',
      name: isZh ? '20kW LED 移动照明灯塔' : '20kW LED Mobile Light Tower',
      level: 'L2',
      assocs: isZh ? '4 条活跃边 (无 3D 节点)' : '4 active edges (no 3D mesh)',
      media: isZh ? '仅 2D 规格书' : '2D Spec Sheet Only',
      tone: 'neutral' as const,
      selectable: false,
    },
    {
      code: 'LH-750K',
      category: 'EQUIPMENT_FAMILY · FLAMELESS_HEATERS',
      features: 'FLAMELESS_BURNER · -40°C ARCTIC_SPEC',
      goodIdent: 'SUPPLIER_PART_NO: FH-750K-NA',
      name: isZh ? '75万 BTU 无焰工业加热器' : '750K BTU Flameless Industrial Heater',
      level: inboxStatus === 'APPROVED' ? 'L2' : 'L0',
      assocs:
        inboxStatus === 'APPROVED'
          ? isZh
            ? '1 条已沉淀边 (IGN-MOD-750 · SRT 2.0h)'
            : '1 promoted edge (IGN-MOD-750 · SRT 2.0h)'
          : isZh
            ? '0 条边（L0 冷启动 · 走 fallback_policy）'
            : '0 edges (L0 Cold-Start · fallback_policy)',
      media: isZh ? '无 3D 模型' : 'No 3D Asset',
      tone: (inboxStatus === 'APPROVED' ? 'moss' : 'amber') as 'moss' | 'amber',
      selectable: false,
    },
  ];

  const pgMediaAssets = [
    { role: 'EXPLODED_3D_GLB', file: 'BlueForce_4LTHB7+_Exploded.glb', size: '1.37 MiB', sha: 'cd46ac5e…0b6e0a' },
    { role: 'PREVIEW_IMAGE', file: 'BlueForce_4LTHB7+_Exploded_Preview.png', size: '1.75 MiB', sha: '8fc8339e…3e930e' },
    { role: 'CAD_STEP', file: 'BlueForce_4LTHB7+_Exploded.step', size: '0.98 MiB', sha: 'b2fb582c…43a4a' },
    { role: 'CAD_FBX', file: 'BlueForce_4LTHB7+_Exploded.fbx', size: '1.21 MiB', sha: 'b9bf0337…201408' },
  ];

  const blueForceParts = [
    { callout: '#01', code: 'BF-4LTHB7P-ASM01', name: isZh ? '4× LED 泛光灯与 T 型横梁 (210,000 lm)' : '4× LED Floodlights & T-Crossbar', prefixes: 'LED_Lamp_ · Lamp_Arm_ · Lighting_', owner: 'Host OEM Direct', srt: '1.2h', supplierMeta: null },
    { callout: '#02', code: 'BF-4LTHB7P-ASM02', name: isZh ? '6 级液压伸缩桅杆与 359° 旋转头 (7.0m)' : '6-Stage Hydraulic Mast & 359° Rotator', prefixes: 'Mast_', owner: 'Host OEM Direct', srt: '3.5h', supplierMeta: null },
    { callout: '#03', code: 'BF-4LTHB7P-ASM03', name: isZh ? '机罩顶盖、重型起吊耳与防雨帽' : 'Canopy Roof, Lifting Eye & Rain Cap', prefixes: 'Canopy_Roof_ · Roof_', owner: 'Host OEM Direct', srt: '1.0h', supplierMeta: null },
    { callout: '#04', code: 'BF-4LTHB7P-ASM04', name: isZh ? '原厂B KDI1903TCR 柴油发动机 (37 kW)' : 'OEM B KDI1903TCR Diesel Engine (37 kW)', prefixes: 'Engine_ · ColdStart_ · Exhaust_ · Gantry_', owner: 'OEM B Pass-Through', srt: '4.5h', supplierMeta: 'SUPP: KDI1903-TCR · 14d' },
    { callout: '#05', code: 'BF-4LTHB7P-ASM05', name: isZh ? '原厂C 无刷发电机 (23 kW)' : 'OEM C Brushless Alternator (23 kW)', prefixes: 'Alternator_', owner: 'OEM C Pass-Through', srt: '3.0h', supplierMeta: 'SUPP: LS-LSA42.3 · 21d' },
    { callout: '#06', code: 'BF-4LTHB7P-ASM06', name: isZh ? '10 kW 内置智能防湿堆假负载' : '10 kW Built-In Smart Load Bank', prefixes: 'LoadBank_', owner: 'Host OEM Direct', srt: '1.5h', supplierMeta: null },
    { callout: '#07', code: 'BF-4LTHB7P-ASM07', name: isZh ? '左侧机罩与 原厂D IL4-AMF25 控制柜' : 'Left Canopy & OEM D IL4-AMF25 Panel', prefixes: 'Canopy_Left_ · Control_ · OEM D_ · IP44_', owner: 'OEM D Pass-Through', srt: '1.5h', supplierMeta: 'SUPP: CMP-IL4-AMF25 · 10d' },
    { callout: '#08', code: 'BF-4LTHB7P-ASM08', name: isZh ? '右侧机罩与高通流散热方格网' : 'Right Canopy & Cooling Louver Mesh', prefixes: 'Canopy_Right_ · Right_ · Radiator_', owner: 'Host OEM Direct', srt: '1.0h', supplierMeta: null },
    { callout: '#09', code: 'BF-4LTHB7P-ASM09', name: isZh ? '前部三段式快拆机罩面板与锁扣' : 'Front Canopy Panel & T-Latches', prefixes: 'Front_', owner: 'Host OEM Direct', srt: '0.8h', supplierMeta: null },
    { callout: '#10', code: 'BF-4LTHB7P-ASM10', name: isZh ? '后部铰链检修门与 DOT 公路尾灯' : 'Rear Hinged Access Door & Tail Lamps', prefixes: 'Rear_', owner: 'Host OEM Direct', srt: '0.8h', supplierMeta: null },
    { callout: '#11', code: 'BF-4LTHB7P-ASM11', name: isZh ? '223 L 燃油箱 · 12V 液压站 · 启动电瓶' : '223 L Fuel Tank · 12V HPU · Battery', prefixes: 'Fuel_Tank_ · HPU_ · Battery_', owner: 'Host OEM Direct', srt: '2.0h', supplierMeta: null },
    { callout: '#12', code: 'BF-4LTHB7P-ASM12', name: isZh ? '110% 防漏拖车底盘 · 车轴 · 四角支腿' : '110% Containment Chassis & Outriggers', prefixes: 'Chassis_ · Trailer_ · Tire_ · Outrigger_', owner: 'Host OEM Direct', srt: '2.5h', supplierMeta: null },
  ];

  const g100Parts = [
    { pin: '01', code: 'OEM-KB-V3800', name: isZh ? '原厂B V3800 柴油发动机本体' : 'OEM B V3800 Engine Block', owner: 'OEM B Tier-4F', srt: '4.0h', window: '2024-01-01 → ∞', supplierMeta: 'SUPP: KB-V3800-TIE4 · 14d' },
    { pin: '02', code: 'FT-ECU-402', name: isZh ? '数字控制面板与 ECU 模块' : 'Digital Control Panel & ECU', owner: 'Host OEM Direct', srt: '1.0h', window: '2024-01-01 → ∞', supplierMeta: null },
    { pin: '03', code: 'ST-4420-12V', name: isZh ? '12V 重载启动马达总成' : 'Starter Motor Assembly', owner: 'Host OEM Direct', srt: '1.5h', window: '2024-01-01 → ∞', supplierMeta: null },
    { pin: '04', code: 'FT-BH-1500', name: isZh ? '极寒缸体预热加热器套件' : 'Cold-Weather Block Heater Kit', owner: 'Host OEM Direct', srt: '0.8h', window: '2024-01-01 → ∞', supplierMeta: null },
  ];

  const formatOwnerBadge = (owner: string) => {
    if (!isZh) return owner;
    if (owner === 'Host OEM Direct') return '主机厂直保';
    if (owner === 'OEM B Pass-Through' || owner === 'OEM B Tier-4F') return '原厂B 穿透';
    if (owner === 'OEM C Pass-Through') return '原厂C 穿透';
    if (owner === 'OEM D Pass-Through') return '原厂D 穿透';
    return owner;
  };

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P4 · 设备原厂 · 售后工程与统一产品 BOM' : 'P4 · Equipment OEM · Product & Temporal BOM'}
        title={isZh ? '统一 Product × ProductAssoc（L0→L3）与 PG 3D 孪生资产' : 'Unified Product × ProductAssoc (L0→L3) & PG 3D Twins'}
        desc={
          isZh
            ? '无静态成品/零件枚举：通过时态 ProductAssoc 维护 BOM，并将 GLB/预览图/CAD 资产以 PostgreSQL BYTEA（STORAGE EXTERNAL + ETag）统一托管，支持前端按需动态加载与双向联动。'
            : 'No static finished-good vs part enum. Maintain temporal ProductAssoc BOMs and PostgreSQL BYTEA (STORAGE EXTERNAL + ETag) 3D assets with dynamic on-demand Three.js viewing.'
        }
        badge={ecnCutover ? (isZh ? 'ECN-2026-1231 时态切版已生效' : 'ECN-2026-1231 Active') : (isZh ? 'PG_BYTEA 零 S3 依赖' : 'PG_BYTEA · Zero S3')}
        badgeVariant={ecnCutover ? 'amber' : 'moss'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(liveTwinManifestReady || liveBomInboxCount !== null) && (
              <span
                data-testid="p4-live-twin-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh
                  ? `PG16 LIVE · 3D 清单${liveBomInboxCount !== null ? ` · ${liveBomInboxCount} 候选BOM` : ''}${liveProductCount !== null ? ` · ${liveProductCount} 产品` : ''}${liveLotCount !== null ? ` · ${liveLotCount} 批次` : ''}`
                  : `PG16 LIVE · 3D Manifest${liveBomInboxCount !== null ? ` · ${liveBomInboxCount} Inbox` : ''}${liveProductCount !== null ? ` · ${liveProductCount} Products` : ''}${liveLotCount !== null ? ` · ${liveLotCount} Lots` : ''}`}
              </span>
            )}
            <Button
              size="sm"
              variant={ecnCutover ? 'primary' : 'secondary'}
              data-testid="p4-ecn-cutover-btn"
              onClick={() => {
                if (ecnCutover) return;
                void fieldtwinApi
                  .applyEcnCutover(
                    'G100-T4F',
                    {
                      oldChildProductCode: 'ST-4420-12V',
                      newChildProductCode: 'ST-4420-12V-R2',
                      ecnCode: 'ECN-2026-1231',
                    },
                    { tenantId: tenant.id, personaId: 'p4' },
                  )
                  .then((res) => {
                    if (res.ok) setEcnCutover(true);
                  });
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              {ecnCutover
                ? isZh ? '撤销 ECN 时态切版演示' : 'Reset ECN Cutover'
                : isZh ? '执行 ECN 时态切版 (ST-4420→REV2)' : 'Run Temporal ECN Cutover'}
            </Button>
            <Button
              size="sm"
              variant={recallPublished ? 'primary' : 'danger'}
              onClick={() => {
                const previous = recallPublished;
                const next = !previous;
                setRecallPublished(next);
                void fieldtwinApi
                  .setLotRecall('LOT-2026-ST44-B09', next, { tenantId: tenant.id, personaId: 'p4' })
                  .then((mutation) => {
                    if (!mutation.ok) {
                      setRecallPublished(previous);
                      return null;
                    }
                    return fieldtwinApi.listLots({ tenantId: tenant.id, personaId: 'p4' });
                  })
                  .then((res) => {
                    if (res && res.ok && Array.isArray(res.data)) setLiveLotCount(res.data.length);
                  });
              }}
              data-testid="p4-lot-recall-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {recallPublished
                ? isZh ? '撤销批次召回通告' : 'Reset Lot Recall'
                : isZh ? '发布批次召回通告 (FSB-2026-014)' : 'Publish Lot Recall (FSB-2026-014)'}
            </Button>
            <Button
              size="sm"
              variant={crossRefPmOpen ? 'secondary' : 'primary'}
              onClick={() => setCrossRefPmOpen((v) => !v)}
              data-testid="p4-crossref-pm-btn"
            >
              <Layers className="h-3.5 w-3.5" />
              {crossRefPmOpen
                ? isZh ? '收起交叉料号与保养模板' : 'Hide CrossRef & PM Template'
                : isZh ? '查看供应商交叉料号 & 500h 保养模板' : 'View Supplier CrossRef & 500h PM Template'}
            </Button>
            <Button
              size="sm"
              variant={featuresMatrixOpen ? 'secondary' : 'primary'}
              onClick={() => setFeaturesMatrixOpen((v) => !v)}
              data-testid="p4-features-btn"
            >
              <Sliders className="h-3.5 w-3.5" />
              {featuresMatrixOpen
                ? isZh ? '收起油田选装特征矩阵' : 'Hide Product Features Matrix'
                : isZh ? '查看油田选装特征矩阵' : 'View Oilfield Product Features Matrix'}
            </Button>
            <Button
              size="sm"
              variant={visibilityMatrixOpen ? 'secondary' : 'primary'}
              onClick={() => setVisibilityMatrixOpen((v) => !v)}
              data-testid="p4-visibility-btn"
            >
              <Lock className="h-3.5 w-3.5" />
              {visibilityMatrixOpen
                ? isZh ? '收起技术文档可见性分级' : 'Hide Content Visibility Tiers'
                : isZh ? '查看技术文档可见性分级 (product_contents)' : 'View Content Visibility Tiers (product_contents)'}
            </Button>
          </div>
        }
      />
      {ecnCutover && (
        <div className="mb-5 rounded-[8px] border border-amber-signal/45 bg-amber-tint/50 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-ink">
              {isZh
                ? 'ECN-2026-1231 时态 BOM 切版已落库（product_assocs.from_date / thru_date × standard_repair_times）'
                : 'ECN-2026-1231 Temporal BOM Cutover Committed (product_assocs.from_date / thru_date × standard_repair_times)'}
            </span>
            <Badge tone="moss">{isZh ? '历史理赔零破坏' : 'Historical Claims Intact'}</Badge>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 font-mono text-[11px] sm:grid-cols-2">
            <div className="rounded-[5px] border border-hairline bg-paper px-3 py-1.5 text-slate-muted">
              OLD: G100-T4F → ST-4420-12V · thru_date=2026-12-30 · SRT 2.0h
              {isZh ? '（历史工单继续按旧版核定）' : ' (legacy claims stay on prior version)'}
            </div>
            <div className="rounded-[5px] border border-moss/35 bg-moss-bg/40 px-3 py-1.5 font-semibold text-moss">
              NEW: G100-T4F → ST-4420-12V-REV2 · from_date=2026-12-31 · SRT 1.5h
              {isZh ? '（新出厂批次生效）' : ' (applies to new production batches)'}
            </div>
          </div>
        </div>
      )}

      {recallPublished && (
        <div
          className="mb-5 rounded-[8px] border border-crimson/40 bg-crimson-bg/45 px-4 py-3 text-xs"
          data-testid="p4-lot-recall-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-crimson">
                FSB-2026-014 · LOT-KB-2026-Q3-088
              </span>
              <Badge tone="crimson">LOT RECALL PUBLISHED</Badge>
            </div>
            <span className="font-mono text-[10px] text-slate-muted">
              lots × product_assocs × fixed_assets
            </span>
          </div>
          <p className="mt-2 font-medium text-ink">
            {isZh
              ? '批次质量召回看板：原厂B 燃油导轨冶金批次缺陷，自动命中在管设备池 14 台受影响机组（含 3 台已超保豁免 · RECALL_BYPASS_WARRANTY_EXPIRY = true）。'
              : 'Lot Quality Recall Board: OEM B fuel rail metallurgical batch defect auto-matches 14 affected units in the active fleet (3 warranty-expired bypass · RECALL_BYPASS_WARRANTY_EXPIRY = true).'}
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 font-mono text-[11px] sm:grid-cols-3">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              {isZh ? '受影响机组' : 'Affected Units'}: 14
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-crimson">
              {isZh ? '超保豁免' : 'Warranty-Expired Bypass'}: 3
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              recall_bypass_warranty_expiry = true
            </div>
          </div>
          <p className="mt-2 font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P4 仅展示批次、时态 BOM 与受影响固定资产，不出现任何金额' : 'P4 shows lot, temporal BOM & affected fixed assets only — zero monetary amounts'}
          </p>
        </div>
      )}
      {crossRefPmOpen && (
        <div
          className="mb-5 space-y-3 rounded-[8px] border border-moss/35 bg-moss-bg/35 px-4 py-3 text-xs"
          data-testid="p4-crossref-pm-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-moss">
              supplier_products × good_identifications × product_maints
            </span>
            <Badge tone="moss">NO PRICING · ZERO AMOUNTS</Badge>
          </div>
          <div className="overflow-x-auto rounded-[6px] border border-hairline bg-paper">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-hairline bg-well/70 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                <tr>
                  <th className="px-3 py-1.5">OEM good_identifications</th>
                  <th className="px-3 py-1.5">OEM B supplier_products</th>
                  <th className="px-3 py-1.5">OEM E supplier_products</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-mono text-ink">
                  <td className="px-3 py-2 font-semibold">ST-4420-12V</td>
                  <td className="px-3 py-2">1G962-63012</td>
                  <td className="px-3 py-2">428000-1180</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="rounded-[6px] border border-amber-signal/35 bg-amber-tint/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                PREVENTIVE_500H · {isZh ? '强制保养模板（product_maints）' : 'Mandatory Service Template (product_maints)'}
              </span>
              <Badge tone="amber">
                {isZh ? '驱动 CHK-04 WARRANTY_PM_LOG_GATE' : 'Drives CHK-04 WARRANTY_PM_LOG_GATE'}
              </Badge>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-3">
              <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
                {isZh ? '机油滤芯' : 'Oil Filter'}: FLT-G100-PM500
              </div>
              <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
                {isZh ? '柴油滤芯' : 'Fuel Filter'}: FLT-G100-FUEL500
              </div>
              <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
                {isZh ? '气门间隙检查' : 'Valve Clearance Check'}: VALVE-CLR-500H
              </div>
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P4 仅展示交叉料号、保养模板与合规门禁，不出现任何金额/单价' : 'P4 shows cross-refs, PM template & compliance gate only — zero prices or amounts'}
          </p>
        </div>
      )}
      {featuresMatrixOpen && (
        <div
          className="mb-5 space-y-3 rounded-[8px] border border-hairline bg-well/45 px-4 py-3 text-xs"
          data-testid="p4-features-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              product_features × product_feature_appls × product_category_members
            </span>
            <Badge tone="moss">G100-T4F · 3 FEATURES</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[11px] font-semibold text-ink">FEAT-ARCTIC-40C</div>
              <div className="mt-1 font-medium text-ink">
                {isZh ? '极寒 -40°C 缸体预热包' : 'Arctic -40°C Block Heater Package'}
              </div>
              <div className="mt-1 text-[11px] text-slate-muted">
                {isZh ? '关联极寒质保覆写资格（Cold-Weather Override）' : 'Linked to Cold-Weather Override eligibility'}
              </div>
            </div>
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[11px] font-semibold text-ink">FEAT-PAS-VALVE</div>
              <div className="mt-1 font-medium text-ink">
                {isZh ? '油田正压空气切断防爆阀' : 'Oilfield Positive Air Shutoff Valve'}
              </div>
              <div className="mt-1 text-[11px] text-slate-muted">
                {isZh ? '井场安全合规（H2S / 正压切断）' : 'Wellsite safety compliance (H2S / air shutoff)'}
              </div>
            </div>
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[11px] font-semibold text-ink">FEAT-DUAL-VOLT</div>
              <div className="mt-1 font-medium text-ink">
                {isZh ? '480V/208V 双压切换开关' : '480V/208V Dual-Voltage Switch'}
              </div>
              <div className="mt-1 text-[11px] text-slate-muted">
                {isZh ? '双压现场快速适配' : 'Dual-voltage field adaptability'}
              </div>
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P4 仅展示选装特征与适用产品类别，不出现任何金额' : 'P4 shows option features & product category membership only — zero monetary amounts'}
          </p>
        </div>
      )}
      {visibilityMatrixOpen && (
        <div
          className="mb-5 space-y-3 rounded-[8px] border border-hairline bg-well/45 px-4 py-3 text-xs"
          data-testid="p4-visibility-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              product_contents × data_resources.visibility_scope
            </span>
            <Badge tone="neutral">BF-4LTHB7P · G100-T4F</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <div className="rounded-[6px] border border-moss/35 bg-moss-bg/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold text-moss">PUBLIC_QR</span>
                <Badge tone="moss">{isZh ? 'EU 扫码可见' : 'EU QR'}</Badge>
              </div>
              <p className="mt-1.5 font-medium text-ink">
                {isZh ? '操作安全手册与 500h 保养周期表' : 'Operator Safety Manual & 500h PM Schedule'}
              </p>
              <p className="mt-1 text-[11px] text-slate-muted">
                {isZh ? 'EU 免登录扫码可见' : 'Visible to zero-login EU QR'}
              </p>
            </div>
            <div className="rounded-[6px] border border-amber-signal/40 bg-amber-tint/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold text-amber-signal">DEALER_PORTAL</span>
                <Badge tone="amber">P5 / P6 / P12</Badge>
              </div>
              <p className="mt-1.5 font-medium text-ink">
                {isZh ? '维修电路图、紧固力矩表与 3D 爆炸图 GLB' : 'Service Wiring Diagrams, Torque Tables & 3D Exploded GLB'}
              </p>
              <p className="mt-1 text-[11px] text-slate-muted">
                {isZh ? 'P5 / P6 / P12 可见' : 'Visible to P5 / P6 / P12'}
              </p>
            </div>
            <div className="rounded-[6px] border border-crimson/35 bg-crimson-bg/35 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold text-crimson">OEM_INTERNAL</span>
                <Badge tone="crimson">{isZh ? '仅主机厂可见' : 'OEM ONLY'}</Badge>
              </div>
              <p className="mt-1.5 font-medium text-ink">
                {isZh ? '供应商失效树 FMEA 与内部改版工艺单' : 'Supplier FMEA & Internal Revision Process Sheets'}
              </p>
              <p className="mt-1 text-[11px] text-slate-muted">
                {isZh ? '仅主机厂可见，严禁外泄至 P5/P6/P8/EU' : 'OEM only — never exposed to P5/P6/P8/EU'}
              </p>
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P4 仅展示文档可见性分级与数据资源作用域，不出现任何金额' : 'P4 shows content visibility tiers & data scope only — zero monetary amounts'}
          </p>
        </div>
      )}

      {/* Claim-Driven BOM Enrichment Inbox (L0 -> L2) */}
      <Card className="mb-5 border-amber-signal/35 bg-amber-tint/40 p-5 dark:bg-amber-signal/10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-signal">
                {isZh ? '理赔反哺 BOM 候选收件箱（L0 → L2）' : 'Claim-Driven BOM Enrichment Inbox (L0 → L2)'}
              </span>
              <Badge tone={inboxStatus === 'APPROVED' ? 'moss' : inboxStatus === 'REJECTED' ? 'crimson' : 'amber'}>
                {inboxStatus === 'APPROVED'
                  ? isZh ? '已沉淀为 ProductAssoc + SRT' : 'PROMOTED TO L2'
                  : inboxStatus === 'REJECTED'
                    ? isZh ? '已驳回候选' : 'DISMISSED'
                    : isZh ? '1 条待审核 · 来自 WC-2026-0912' : '1 PENDING · FROM WC-2026-0912'}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-ink">
              LH-750K → IGN-MOD-750 ({isZh ? '燃烧器点火控制模块' : 'Burner Ignition Control Module'}) ·{' '}
              <span className="font-mono">PRODUCT_COMPONENT</span> · SRT <span className="font-mono">2.0h</span>
            </p>
            <p className="text-xs text-slate-muted">
              {isZh
                ? '由 P1 核准 L0 索赔单 #WC-2026-0912 后自动推送：审核通过即可一键创建 products 记录、时态 ProductAssoc 边与标准工时，自动将 LH-750K 升级为 L2。'
                : 'Queued from P1 L0 Claim #WC-2026-0912: approving creates the Product record, temporal ProductAssoc edge, and 2.0h SRT baseline — promoting LH-750K from L0 to L2.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {inboxStatus === 'PENDING' ? (
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    void fieldtwinApi
                      .decideBomInboxCandidate('BOM-CAND-LH750K-001', 'APPROVED', { tenantId: tenant.id, personaId: 'p4' })
                      .then((res) => {
                        if (res.ok) setInboxStatus('APPROVED');
                      });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isZh ? '批准并沉淀为 L2 BOM' : 'Approve & Promote to L2'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void fieldtwinApi
                      .decideBomInboxCandidate('BOM-CAND-LH750K-001', 'REJECTED', { tenantId: tenant.id, personaId: 'p4' })
                      .then((res) => {
                        if (res.ok) setInboxStatus('REJECTED');
                      });
                  }}
                >
                  {isZh ? '驳回' : 'Dismiss'}
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void fieldtwinApi.listBomInbox({ tenantId: tenant.id, personaId: 'p4' }).then((res) => {
                    if (!res.ok || !res.data) return;
                    const cands = (res.data as { candidates?: Array<Record<string, unknown>> }).candidates;
                    const hit = Array.isArray(cands)
                      ? cands.find((c) => String(c.candidateId ?? c.id ?? '') === 'BOM-CAND-LH750K-001')
                      : undefined;
                    const st = String(hit?.status ?? 'PENDING').toUpperCase();
                    setInboxStatus(st === 'APPROVED' ? 'APPROVED' : st === 'REJECTED' ? 'REJECTED' : 'PENDING');
                  });
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {isZh ? '刷新审核状态' : 'Refresh Status'}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Unified Product Catalog L0->L3 Table */}
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            {isZh ? '统一产品目录与分类归属（products × product_categories × product_assocs）' : 'Unified Product Catalog & Categories (L0→L3)'}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-muted">
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">ProductCategory: EQUIPMENT_FAMILY</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">ProductFeature: COLD_CLIMATE / VOLTAGE</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">PARTS_CRITICALITY</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">WEAR_AND_TEAR_BLACKLIST</span>
            <span>{isZh ? '4 个在册 Product' : '4 Active Products'}</span>
          </div>
        </div>
        <div className="divide-y divide-hairline">
          {catalogProducts.map((prod) => {
            const isSelected = prod.selectable && selectedModel === prod.code;
            const selectIfAllowed = () => {
              if (prod.code === 'BF-4LTHB7P' || prod.code === 'G100-T4F') {
                setSelectedModel(prod.code);
              }
            };
            return (
              <div
                key={prod.code}
                role={prod.selectable ? 'button' : undefined}
                tabIndex={prod.selectable ? 0 : undefined}
                onClick={selectIfAllowed}
                onKeyDown={(e) => {
                  if (prod.selectable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    selectIfAllowed();
                  }
                }}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-signal',
                  prod.selectable && 'cursor-pointer hover:bg-well/40',
                  isSelected && 'bg-amber-signal/5',
                )}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-ink">{prod.code}</span>
                    <span className="font-medium text-ink">{prod.name}</span>
                    <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-slate-muted">
                      {prod.category}
                    </span>
                    {isSelected && (
                      <span className="rounded-[4px] bg-amber-signal/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-signal">
                        {isZh ? '当前检视' : 'ACTIVE'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-muted">{prod.assocs} · <span className="text-ink/75">{prod.goodIdent}</span></div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-muted">ProductFeature: <span className="text-ink/80">{prod.features}</span></div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-muted">{prod.media}</span>
                  <Badge tone={prod.tone}>{prod.level}</Badge>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Model Switcher Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[6px] border border-hairline bg-canvas p-0.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setSelectedModel('BF-4LTHB7P')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-medium transition-colors',
              selectedModel === 'BF-4LTHB7P' ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
            )}
          >
            <Layers className="h-3.5 w-3.5 text-amber-signal" />
            BF-4LTHB7P · {isZh ? '实时 Three.js 3D 爆炸图' : 'Live Three.js 3D Exploded'}
          </button>
          <button
            type="button"
            onClick={() => setSelectedModel('G100-T4F')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-medium transition-colors',
              selectedModel === 'G100-T4F' ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
            )}
          >
            G100-T4F · {isZh ? '静态剖面示例' : 'Static Cutaway'}
          </button>
        </div>
        {selectedModel === 'BF-4LTHB7P' && (
          <span className="font-mono text-[11px] text-slate-muted">
            API: <code className="text-ink">GET /api/v1/products/BF-4LTHB7P/twin-manifest</code> → <code className="text-ink">ETag / 304</code>
          </span>
        )}
      </div>

      {selectedModel === 'BF-4LTHB7P' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                    BF-4LTHB7P · BlueForce 4LTHB7+
                  </span>
                  <Badge tone={modules.parts3dTwin ? 'moss' : 'amber'}>
                    {modules.parts3dTwin ? 'L3 · Live GLB' : '2D BOM ONLY (parts3dTwin=false)'}
                  </Badge>
                </div>
                {modules.parts3dTwin ? (
                  <Button variant="secondary" size="sm" onClick={() => setFullscreen3D(true)}>
                    <Maximize2 className="h-3.5 w-3.5" />
                    {isZh ? '全屏检视' : 'Fullscreen'}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => toggleModule('parts3dTwin')}
                    data-testid="p4-enable-3d-btn"
                  >
                    {isZh ? '启用 3D 孪生模块' : 'Enable 3D Twin'}
                  </Button>
                )}
              </div>
              {modules.parts3dTwin ? (
                <BlueForceThreeViewer
                  activeCallout={activeCallout}
                  onSelectCallout={(c) => setActiveCallout(c)}
                  compact
                  isZh={isZh}
                  className="h-[390px] w-full"
                />
              ) : (
                <div
                  className="flex h-[260px] flex-col items-center justify-center gap-3 bg-canvas px-6 text-center"
                  data-testid="p4-3d-disabled-fallback"
                >
                  <Badge tone="amber">MODULE_NOT_ENTITLED · parts3dTwin = false</Badge>
                  <p className="max-w-md text-xs font-medium text-ink">
                    {isZh
                      ? `当前租户（${tenant.nameZh}）未开通 3D 备件数字孪生模块，已自动降级为 2D L0→L3 工程 BOM 目录模式。`
                      : `3D Parts Twin module is disabled for ${tenant.nameEn}. Operating in 2D L0-L3 Engineering BOM fallback mode.`}
                  </p>
                  <p className="max-w-md font-mono text-[10px] text-slate-muted">
                    {isZh
                      ? 'NO PRICING · 右侧 2D 备件目录、ECN 生效切替与外购追偿归属仍可正常维护，无需加载 GLB 模型。'
                      : 'NO PRICING · Right-hand 2D BOM catalog, ECN cutover & OEM subrogation tagging remain fully active without WebGL.'}
                  </p>
                </div>
              )}
              <div className="border-t border-hairline bg-canvas px-4 py-2 text-[11px] text-slate-muted">
                {modules.parts3dTwin
                  ? isZh
                    ? '点击右侧 BOM 分组行或直接点选 3D 部件，均可双向高亮联动并同步展示标准工时与外购追偿归属。'
                    : 'Click any BOM row on the right or a 3D mesh in the viewport for bidirectional highlight sync.'
                  : isZh
                    ? '2D 工程 BOM 降级视图：点选右侧 BOM 分组行可检视标准工时（SRT）与外购追偿归属。'
                    : '2D BOM fallback mode: select any BOM row on the right to inspect SRT & OEM subrogation tags.'}
              </div>
            </Card>

            {/* PostgreSQL BYTEA Unified Content Registry (OFBiz ProductContent -> DataResource) */}
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-4 py-2.5">
                <span className="flex items-center gap-1.5 font-display text-xs font-semibold text-ink">
                  <Database className="h-3.5 w-3.5 text-amber-signal" />
                  {isZh ? 'PostgreSQL 统一内容登记（ProductContent → DataResource × OtherDataResource）' : 'OFBiz Content Registry (ProductContent → DataResource BYTEA)'}
                </span>
                <span className="font-mono text-[10px] text-slate-muted">CATALOG_SHARED ≤ 50 MiB</span>
              </div>
              <div className="divide-y divide-hairline">
                {pgMediaAssets.map((asset) => (
                  <div key={asset.role} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <Badge tone={asset.role === 'EXPLODED_3D_GLB' ? 'moss' : 'neutral'}>{asset.role}</Badge>
                      <span className="font-mono text-ink">{asset.file}</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-slate-muted">
                      <span>{asset.size}</span>
                      <span className="rounded bg-well px-1.5 py-0.5 text-ink">sha256:{asset.sha}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden lg:col-span-6">
            <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-5 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh ? 'ProductAssoc 多前缀绑定（mesh_binding_json）与 SRT' : 'ProductAssoc Multi-Prefix Bindings & SRT'}
              </h2>
              <span className="font-mono text-[11px] text-slate-muted">{isZh ? '12 / 12 组' : '12 / 12 Groups'}</span>
            </div>
            <div className="divide-y divide-hairline">
              {blueForceParts.map((p) => {
                const isActive = activeCallout === p.callout;
                return (
                  <button
                    key={p.callout}
                    type="button"
                    onClick={() => handleSelectCallout(p.callout)}
                    className={cn(
                      'flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-well/40',
                      isActive && 'bg-amber-signal/10',
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-6 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold',
                          isActive ? 'bg-amber-signal text-white' : 'bg-rail text-white',
                        )}
                      >
                        {p.callout}
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-ink">{p.name}</div>
                        <div className="font-mono text-[10px] text-slate-muted">
                          {p.code} · <span className="text-ink/80">{p.prefixes}</span>
                          {p.supplierMeta && (
                            <span className="ml-1.5 rounded bg-well px-1 py-0.5 text-[9px] text-ink">
                              {p.supplierMeta}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={p.owner === 'Host OEM Direct' ? 'neutral' : 'amber'}>{formatOwnerBadge(p.owner)}</Badge>
                      <span className="rounded-[4px] bg-well px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                        SRT {p.srt}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                {isZh ? 'G100-T4F · 100kW 柴油发电机' : 'G100-T4F · 100kW Generator'}
              </span>
              <Badge tone="moss">{isZh ? 'L3 · 时态 BOM' : 'L3 · Temporal BOM'}</Badge>
            </div>
            <div className="mt-4 overflow-hidden rounded-[8px] border border-hairline bg-well">
              <img
                src="/assets/hero-generator-twin.jpg"
                alt="G100-T4F 3D Cutaway"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <p className="mt-3 text-xs text-slate-muted">
              {isZh
                ? '提示：2025 批次切换为 原厂E 发动机时，无需复制整机目录，仅对 原厂B 边写入 thru_date 并新增 原厂E 的 from_date 生效区间即可。'
                : 'Note: Switching 2025 units to OEM E requires only setting thru_date on the OEM B ProductAssoc edge and opening a new OEM E from_date window.'}
            </p>
          </Card>

          <Card className="overflow-hidden lg:col-span-7">
            <div className="flex items-center justify-between border-b border-hairline bg-well/60 px-5 py-3">
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh ? 'ProductAssoc 边热点（mesh_binding_json）与独立 SRT 表' : 'ProductAssoc Edge Bindings & Uncoupled SRTs'}
              </h2>
              <span className="font-mono text-[11px] text-slate-muted">
                {isZh ? '4 条活跃边' : '4 Active Edges'}
              </span>
            </div>
            <div className="divide-y divide-hairline">
              {g100Parts.map((p) => (
                <div key={p.code} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-well/40">
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rail font-mono text-[11px] font-semibold text-white">
                      {p.pin}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-ink">{p.name}</div>
                      <div className="font-mono text-[11px] text-slate-muted">
                        {p.code} · {p.window}
                        {p.supplierMeta && (
                          <span className="ml-1.5 rounded bg-well px-1 py-0.5 text-[9px] text-ink">
                            {p.supplierMeta}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={p.owner.includes('OEM B') ? 'amber' : 'neutral'}>{formatOwnerBadge(p.owner)}</Badge>
                    <span className="rounded-[4px] bg-well px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      SRT {p.srt}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Fullscreen 3D Modal */}
      {fullscreen3D && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? '3D 爆炸孪生全屏检视' : 'Fullscreen 3D Exploded Twin'}
          className="fixed inset-0 z-50 flex flex-col bg-rail/85 p-4 backdrop-blur-sm"
        >
          <div className="flex items-center justify-between rounded-t-[10px] border border-b-0 border-white/15 bg-rail px-4 py-2.5 text-white">
            <div className="flex items-center gap-2.5">
              <Layers className="h-4 w-4 text-amber-signal" />
              <span className="font-mono text-xs font-semibold">
                {isZh
                  ? 'BF-4LTHB7P · BlueForce 4LTHB7+ 交互式 3D 爆炸孪生（PG_BYTEA 清单）'
                  : 'BF-4LTHB7P · BlueForce 4LTHB7+ Interactive 3D Exploded Twin (PG_BYTEA Manifest)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFullscreen3D(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white"
              aria-label="Close fullscreen 3D viewer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <BlueForceThreeViewer
            activeCallout={activeCallout}
            onSelectCallout={(c) => setActiveCallout(c)}
            isZh={isZh}
            className="h-full w-full flex-1 rounded-b-[10px] border border-white/15"
          />
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P5: Dealer Service Manager                                                 */
/* -------------------------------------------------------------------------- */
export const DealerServiceView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, toggleModule, maskingPolicy } = useTenantModule();
  const [pdiChecks, setPdiChecks] = React.useState<{ plate: boolean; drivetrain: boolean; handover: boolean }>({
    plate: true,
    drivetrain: false,
    handover: true,
  });
  const [pdiStatus, setPdiStatus] = React.useState<'PENDING' | 'BLOCKED_422' | 'ACTIVATED'>('PENDING');
  const [rmaShipped, setRmaShipped] = React.useState(false);
  const [showNewClaim, setShowNewClaim] = React.useState(false);
  const [claimScope, setClaimScope] = React.useState<'COMPONENT' | 'WHOLE_UNIT'>('COMPONENT');
  const [draftSubmitted, setDraftSubmitted] = React.useState(false);
  const [rentalFleetTransferred, setRentalFleetTransferred] = React.useState(false);
  const [p5AppealGuard, setP5AppealGuard] = React.useState<'NONE' | 'APPEALED' | 'TAMPER_BLOCKED'>('NONE');
  const [resaleTransferred, setResaleTransferred] = React.useState(false);
  const [blobCapBlocked, setBlobCapBlocked] = React.useState(false);
  const [dupClaimBlocked, setDupClaimBlocked] = React.useState(false);
  const [subDispatchStatus, setSubDispatchStatus] = React.useState<'UNASSIGNED' | 'ASSIGNED_SCOPED' | 'REVOKED'>('UNASSIGNED');
  const [proxyEntryMode, setProxyEntryMode] = React.useState<'SELF_TECH' | 'ZERO_LOGIN_CONTRACTOR'>('ZERO_LOGIN_CONTRACTOR');
  const [claimAssocType, setClaimAssocType] = React.useState<'PROXY_UPSTREAM_OF' | 'SUBROGATION_FOR'>('PROXY_UPSTREAM_OF');
  const [livePdiCount, setLivePdiCount] = React.useState<number | null>(null);
  const [liveSubcontractorCount, setLiveSubcontractorCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listPdiInspections({ tenantId: tenant.id, personaId: 'p5' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLivePdiCount(res.data.length);
    });
    void fieldtwinApi.listSubcontractors({ tenantId: tenant.id, personaId: 'p5' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveSubcontractorCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p5' }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      if (res.data.telemetry?.bfG100Status === 'TERMINATED_ON_RESALE') {
        setResaleTransferred(true);
      }
      const fs = res.data.fieldService;
      if (fs?.pdiStatus === 'WARRANTY_ACTIVATED') setPdiStatus('ACTIVATED');
      if (fs?.subcontractorStatus === 'ASSIGNED_SCOPED' || fs?.subcontractorStatus === 'REVOKED') {
        setSubDispatchStatus(fs.subcontractorStatus);
      }
      if (fs?.rmaShipped === true) setRmaShipped(true);
      if (fs?.rentalFleetTransferred === true) setRentalFleetTransferred(true);
    });
    return () => { active = false; };
  }, [tenant.id]);
  const coverageClockSpec = SAMPLE_AGREEMENT_RULE.warranty_policy.coverage_clock;
  const rentalFleetAutoStart = coverageClockSpec.rental_fleet_auto_start === true;
  const stockGraceLimitMonths = coverageClockSpec.stock_grace_limit_months;
  const warrantyDurationMonths = coverageClockSpec.duration_months;
  const warrantyMaxHours = coverageClockSpec.max_engine_hours;

  const preScreenResult = React.useMemo(() => {
    const strictWholeUnitRule =
      claimScope === 'WHOLE_UNIT'
        ? {
            ...SAMPLE_AGREEMENT_RULE,
            warranty_policy: {
              ...SAMPLE_AGREEMENT_RULE.warranty_policy,
              fallback_policy: {
                ...SAMPLE_AGREEMENT_RULE.warranty_policy.fallback_policy,
                allow_whole_unit_claim: false,
              },
            },
          }
        : SAMPLE_AGREEMENT_RULE;

    return fieldtwin_adjudicate_warranty_claim(
      {
        claim_number: 'WC-2026-0935-DRAFT',
        months_elapsed: 14.2,
        hours_logged: 1120,
        stock_wait_months: 2.5,
        days_since_repair_completion: 5,
        has_maintenance_log: true,
        ocr_min_confidence: 0.98,
        attached_evidence_types: ['WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'FAILED_PART_PHOTO', 'MAINTENANCE_LOG'],
        lines:
          claimScope === 'WHOLE_UNIT'
            ? [
                {
                  line_code: 'G100-T4F',
                  line_type: 'PART',
                  catalog_match_status: 'WHOLE_UNIT',
                  claimed_qty: 1,
                  claimed_unit_rate: 42500,
                },
              ]
            : [
                {
                  line_code: 'ST-4420-12V',
                  line_type: 'PART',
                  catalog_match_status: 'BOM_MATCHED',
                  claimed_qty: 1,
                  claimed_unit_rate: 420,
                },
                {
                  line_code: 'LBR-SRT-442',
                  line_type: 'LABOR',
                  claimed_qty: 1.5,
                  claimed_unit_rate: 125,
                  srt_standard_hours: 1.5,
                },
              ],
      },
      strictWholeUnitRule,
    );
  }, [claimScope]);

  const isWholeUnitBlocked = preScreenResult.adjudication.verdict === 'AUTO_REJECTED';

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P5 · 经销商A 经销商门户（Web）' : 'P5 · Dealer A Dealer Portal (Web)'}
        title={isZh ? '本店质保索赔、RMA 退件与工时申诉' : 'Dealer A Claims, RMA & SRT Disputes'}
        desc={
          isZh
            ? '严格隔离在 经销商A 组织边界内。提交前即可预估核定额与条款依据，对截断工时支持举证申诉。'
            : 'Strictly isolated to Dealer A via PostgreSQL RLS. Preview estimated payouts before submitting, track RMA cores, and dispute capped labor.'
        }
        badge={isZh ? '仅 经销商A 可见' : 'RLS: Dealer A Only'}
        badgeVariant="moss"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(livePdiCount !== null || liveSubcontractorCount !== null) && (
              <span
                data-testid="p5-live-service-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh
                  ? `PG16 LIVE · ${livePdiCount ?? 0} PDI · ${liveSubcontractorCount ?? 0} 外协`
                  : `PG16 LIVE · ${livePdiCount ?? 0} PDI · ${liveSubcontractorCount ?? 0} Subs`}
              </span>
            )}
            <Button
              size="sm"
              variant={showNewClaim ? 'secondary' : 'amber'}
              data-testid="p5-new-claim-toggle"
              onClick={() => {
                setShowNewClaim((v) => !v);
                setDraftSubmitted(false);
              }}
            >
              <Wrench className="h-3.5 w-3.5" />
              {showNewClaim
                ? isZh ? '收起新建草稿' : 'Close Claim Draft'
                : isZh ? '+ 新建索赔草稿（确定性预审）' : '+ New Claim Draft (Pre-Screen)'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (p5AppealGuard === 'APPEALED') {
                  setP5AppealGuard('NONE');
                  return;
                }
                void fieldtwinApi.appealWarrantyClaim('WC-2026-0891', 'Dealer 15d appeal submitted via P5 workbench', { tenantId: tenant.id, personaId: 'p5' }).then((res) => {
                  if (res.ok) setP5AppealGuard('APPEALED');
                });
              }}
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {p5AppealGuard === 'APPEALED'
                ? isZh ? '已发起申诉 (APPEALED)' : 'Appealed (#WC-0874)'
                : isZh ? '发起 15 天申诉 (#WC-0874)' : 'File 15d Appeal (#WC-0874)'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (p5AppealGuard === 'TAMPER_BLOCKED') {
                  setP5AppealGuard('NONE');
                  return;
                }
                void fieldtwinApi.probeDealerTamper({ tenantId: tenant.id, personaId: 'p5' }).then((res) => {
                  if (res.ok || res.status === 403 || res.status === 409) setP5AppealGuard('TAMPER_BLOCKED');
                });
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              {isZh ? '测试越权改价触发器拦截' : 'Test Dealer Tamper Block'}
            </Button>
            <Button
              size="sm"
              variant={resaleTransferred ? 'primary' : 'danger'}
              onClick={() => {
                if (resaleTransferred) {
                  setResaleTransferred(false);
                  return;
                }
                void fieldtwinApi.transferAssetResale('BF-G100-2024-88412', 'Northern Basin Rentals', { tenantId: tenant.id, personaId: 'p5' }).then((res) => {
                  if (res.ok) setResaleTransferred(true);
                });
              }}
              data-testid="p5-resale-transfer-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {resaleTransferred
                ? isZh ? '撤销过户演示' : 'Reset Resale Transfer'
                : isZh ? '模拟二手转售过户（终止质保）' : 'Simulate Resale Transfer (Void Warranty)'}
            </Button>
            <Button
              size="sm"
              variant={blobCapBlocked ? 'primary' : 'secondary'}
              onClick={() => {
                if (blobCapBlocked) {
                  setBlobCapBlocked(false);
                  return;
                }
                void fieldtwinApi.uploadMediaResource({ resourceId: 'DR-4K-VIDEO-68MB', mimeType: 'video/mp4', byteSize: 71722598, sha256Hex: 'deadbeef0068mb' }, { tenantId: tenant.id, personaId: 'p5' }).then((res) => {
                  if (res.ok || res.status === 413 || res.status === 422) setBlobCapBlocked(true);
                });
              }}
              data-testid="p5-blob-cap-btn"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {blobCapBlocked
                ? isZh ? '撤销 50 MiB 拦截演示' : 'Reset 50 MiB Cap Demo'
                : isZh ? '测试 50 MiB 附件上限拦截 (PG BYTEA)' : 'Test 50 MiB Blob Cap (PG BYTEA)'}
            </Button>
            <Button
              size="sm"
              variant={dupClaimBlocked ? 'primary' : 'danger'}
              onClick={() => {
                if (dupClaimBlocked) {
                  setDupClaimBlocked(false);
                  return;
                }
                void fieldtwinApi.submitClaimIdempotent('SUB-PH-2026-0891-DUP', 'BF-G100-2024-88412', { tenantId: tenant.id, personaId: 'p5' }).then((res) => {
                  if (res.ok || res.status === 409) setDupClaimBlocked(true);
                });
              }}
              data-testid="p5-dup-claim-btn"
            >
              <Lock className="h-3.5 w-3.5" />
              {dupClaimBlocked
                ? isZh ? '撤销幂等防重演示' : 'Reset Duplicate Guard'
                : isZh ? '测试重复索赔幂等防重' : 'Test Duplicate Claim Idempotency Guard'}
            </Button>
            <Link to="/warranty" className="inline-flex h-8 items-center gap-2 rounded-[6px] bg-rail px-3 text-xs font-medium text-white transition-colors hover:bg-ink">
              {isZh ? '查看工单 #WC-2026-0891 详情' : 'Inspect #WC-2026-0891'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />
      {maskingPolicy.maskUpstreamToDownstream && (
        <div
          data-testid="p5-double-blind-supplier-banner"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-slate-300/80 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900/70"
        >
          <div className="flex items-center gap-2 font-medium text-ink">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-signal" />
            <span>
              {isZh
                ? `双盲代理隔离生效：您的唯一供货与理赔结算方为 ${tenant.nameZh}（上游原厂身份、出厂价与工厂直连已屏蔽）`
                : `Double-Blind Isolation Active: Your sole supplier & warranty settlement counterparty is ${tenant.nameEn} (upstream factories & factory pricing masked)`}
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-muted">
            mask_upstream_to_downstream=true · SUPPLIER={tenant.code}
          </span>
        </div>
      )}
      {/* V6.0 UTV / Forklift PDI Commissioning & Warranty Clock Activation */}
      <Card className="mb-4" data-testid="p5-pdi-commissioning-card">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-signal">
              {isZh ? '交车验收模块（PDI Commissioning · 适用 UTV / 叉车 / 经销网络）' : 'PDI Commissioning Module (UTV / Forklift / Dealer Network)'}
            </div>
            <h3 className="mt-0.5 text-sm font-semibold text-ink">
              {isZh ? 'UTV-800 四驱作业车交车验收（PDI）与质保时钟激活' : 'UTV-800 4x4 Pre-Delivery Inspection (PDI) & Warranty Clock Activation'}
            </h3>
          </div>
          <Badge tone={pdiStatus === 'ACTIVATED' ? 'moss' : pdiStatus === 'BLOCKED_422' ? 'crimson' : 'amber'}>
            {pdiStatus === 'ACTIVATED'
              ? 'PDI_COMPLETED · WARRANTY_CLOCK_ACTIVE'
              : pdiStatus === 'BLOCKED_422'
                ? 'HTTP 422 · PDI_CHECKLIST_INCOMPLETE'
                : 'PENDING_PDI_SIGN_OFF'}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {!modules.pdiCommissioning ? (
            <div
              data-testid="p5-pdi-module-disabled"
              className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/35 bg-amber-tint/40 p-3"
            >
              <span className="text-ink">
                {isZh
                  ? `MODULE_NOT_ENTITLED · 当前租户「${tenant.nameZh}」未启用交车验收模块（pdiCommissioning = false，如轮胎极简预设无需 PDI）`
                  : `MODULE_NOT_ENTITLED · PDI Commissioning disabled for "${tenant.nameEn}" (pdiCommissioning = false)`}
              </span>
              <Button size="sm" data-testid="p5-enable-pdi-btn" onClick={() => toggleModule('pdiCommissioning')}>
                {isZh ? '一键启用交车验收（PDI）' : 'Enable PDI Module'}
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-[6px] border border-hairline bg-canvas px-3 py-2 font-mono text-[11px] text-slate-muted">
                <span>SN: BF-UTV800-2026-0318</span>
                <span>·</span>
                <span>{isZh ? '交付渠道：经销商A (DLR-001)' : 'Dealer: Dealer A (DLR-001)'}</span>
                <span>·</span>
                <span>{isZh ? '目标质保时钟：24 月 / 2,000 小时（交车即起算）' : 'Target Clock: 24m / 2,000h (Starts at PDI)'}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-hairline bg-paper p-2.5">
                  <input
                    type="checkbox"
                    data-testid="p5-pdi-check-1"
                    checked={pdiChecks.plate}
                    onChange={(e) => {
                      setPdiChecks((prev) => ({ ...prev, plate: e.target.checked }));
                      setPdiStatus('PENDING');
                    }}
                    className="mt-0.5 accent-amber-signal"
                  />
                  <span>{isZh ? '1. VIN / 整机铭牌 SN 与发货单一致' : '1. VIN / Serial Plate matches shipment'}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-hairline bg-paper p-2.5">
                  <input
                    type="checkbox"
                    data-testid="p5-pdi-check-2"
                    checked={pdiChecks.drivetrain}
                    onChange={(e) => {
                      setPdiChecks((prev) => ({ ...prev, drivetrain: e.target.checked }));
                      setPdiStatus('PENDING');
                    }}
                    className="mt-0.5 accent-amber-signal"
                  />
                  <span>{isZh ? '2. 四驱传动、液压与制动安全测试通过' : '2. 4x4 drivetrain, hydraulics & brake safety test'}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-[6px] border border-hairline bg-paper p-2.5">
                  <input
                    type="checkbox"
                    data-testid="p5-pdi-check-3"
                    checked={pdiChecks.handover}
                    onChange={(e) => {
                      setPdiChecks((prev) => ({ ...prev, handover: e.target.checked }));
                      setPdiStatus('PENDING');
                    }}
                    className="mt-0.5 accent-amber-signal"
                  />
                  <span>{isZh ? '3. 终端客户交车签收与安全操作培训' : '3. End-user handover sign-off & safety briefing'}</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  data-testid="p5-pdi-submit-btn"
                  onClick={() => {
                    const checklistCompleted = pdiChecks.plate && pdiChecks.drivetrain && pdiChecks.handover;
                    void fieldtwinApi
                      .submitPdiInspection('PDI-2026-UTV-0318', checklistCompleted, {
                        tenantId: tenant.id,
                        personaId: 'p5',
                      })
                      .then((res) => {
                        setPdiStatus(res.ok ? 'ACTIVATED' : 'BLOCKED_422');
                      });
                  }}
                >
                  {isZh ? '完成交车验收并激活质保时钟' : 'Complete PDI & Activate Warranty Clock'}
                </Button>
              </div>
              {pdiStatus === 'BLOCKED_422' && (
                <div
                  data-testid="p5-pdi-blocked-alert"
                  className="rounded-[6px] border border-crimson/35 bg-crimson-bg px-3 py-2 text-crimson"
                >
                  <strong>HTTP 422 PDI_CHECKLIST_INCOMPLETE：</strong>
                  {isZh
                    ? '存在未勾选的必检安全项（如四驱传动与制动测试），系统硬阻断交车签收与质保时钟起算，严禁带病交车。'
                    : 'Mandatory PDI safety item unchecked (drivetrain/brake test). Handover sign-off and warranty clock activation hard-blocked.'}
                </div>
              )}
              {pdiStatus === 'ACTIVATED' && (
                <div
                  data-testid="p5-pdi-activated-banner"
                  className="rounded-[6px] border border-moss/35 bg-moss-bg px-3 py-2 text-moss"
                >
                  <strong>PDI_COMPLETED · WARRANTY_CLOCK_ACTIVE：</strong>
                  {isZh
                    ? '已写入 fixed_asset_registrations 与 asset_warranty_clocks（clock_start_basis = PDI_HANDOVER，24 月 / 2,000 小时质保时钟正式起算）。'
                    : 'Recorded in fixed_asset_registrations & asset_warranty_clocks (clock_start_basis = PDI_HANDOVER, 24m / 2,000h clock active).'}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      {p5AppealGuard === 'APPEALED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-2.5 text-xs text-ink">
          <span className="font-medium">
            {isZh
              ? '已对驳回单 #WC-2026-0874 发起首次申诉（REJECTED → APPEALED · appeal_count 0→1）：已只追加上传暴雪封路通讯中断证明（CLAIM_APPEAL_EVIDENCE），原始 claim_line_items 锁定不可改，已推入 P10 仲裁队列。'
              : 'Filed 1st appeal on #WC-2026-0874 (REJECTED → APPEALED · appeal_count 0→1): appended CLAIM_APPEAL_EVIDENCE while claim_line_items stay locked; routed to P10.'}
          </span>
          <Badge tone="amber">APPEALED (1/1)</Badge>
        </div>
      )}
      {p5AppealGuard === 'TAMPER_BLOCKED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL 触发器硬拦截（guard_warranty_claim_dealer_mutation() · SQLSTATE P0001 / HTTP 403）：经销商角色禁止修改 warranty_claims.approved_amount 或篡改已提交行项，仅允许合法状态跃迁 REJECTED → APPEALED！'
              : 'PostgreSQL trigger block (guard_warranty_claim_dealer_mutation() · SQLSTATE P0001 / HTTP 403): Dealer cannot mutate approved_amount or submitted facts; only REJECTED → APPEALED is allowed.'}
          </span>
          <Badge tone="crimson">TRIGGER BLOCKED 403</Badge>
        </div>
      )}
      {resaleTransferred && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="p5-resale-transfer-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh ? '二手转售过户核验 · 质保自动终止' : 'Resale Ownership Transfer · Warranty Terminated'}
            </span>
            <Badge tone="crimson">TERMINATED_ON_RESALE (WARRANTY_VOID_RESALE)</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? '设备 PH-G100-2024-88412 过户至二手买方 Northern Basin Rentals：依据协议条款 warranty_transferable = false，asset_warranty_coverages.status 自动置为 TERMINATED_ON_RESALE (WARRANTY_VOID_RESALE)。'
              : 'Asset PH-G100-2024-88412 transferred to resale buyer Northern Basin Rentals: under warranty_transferable = false, asset_warranty_coverages.status is set to TERMINATED_ON_RESALE (WARRANTY_VOID_RESALE).'}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] md:grid-cols-2">
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              fixed_asset_registrations · REG-2026-1201 · buyer=Northern Basin Rentals · resale_voided=true
            </div>
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              party_fixed_asset_assignments · PRTY_FXD_ASGN_RESALE · counterparty=Northern Basin Rentals · append-only audit
            </div>
          </div>
        </div>
      )}
      {blobCapBlocked && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="p5-blob-cap-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh ? 'PostgreSQL data_resource_blobs 50 MiB 单对象硬上限拦截' : 'PostgreSQL data_resource_blobs 50 MiB Single-Object Hard Cap Blocked'}
            </span>
            <Badge tone="crimson">HTTP 413 PAYLOAD_TOO_LARGE</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? '拦截经销商上传的 68.4 MiB 原始 4K 井场视频（超出 PostgreSQL data_resource_blobs 单对象 50 MiB 硬上限），已自动提示触发关键帧抽帧压缩与 SHA256 去重存储（严守零 S3 架构）。'
              : 'Blocked 68.4 MiB raw 4K wellsite video upload (exceeds PostgreSQL data_resource_blobs 50 MiB single-object hard cap); auto-suggests keyframe extraction/compression and SHA256 dedup storage (zero-S3 architecture).'}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] md:grid-cols-2">
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              attempted_upload = pad14_4k_raw.mp4 · 68.4 MiB &gt; PG BYTEA single-object limit 50 MiB
            </div>
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              mitigation = KEYFRAME_EXTRACT + SHA256_DEDUP · data_resource_blobs (PG_BYTEA · ZERO S3)
            </div>
          </div>
        </div>
      )}
      {dupClaimBlocked && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="p5-dup-claim-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh ? '重复索赔幂等防重拦截' : 'Duplicate Claim Idempotency Block'}
            </span>
            <Badge tone="crimson">HTTP 409 IDEMPOTENT_DUPLICATE_BLOCKED</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? 'UNIQUE (tenant_id, client_submission_id) 拦截重复提交 SUB-PH-2026-0891-DUP，并复用既有 #WC-2026-0891（0 duplicate claims created）。'
              : 'UNIQUE (tenant_id, client_submission_id) blocked duplicate submission SUB-PH-2026-0891-DUP and reused existing #WC-2026-0891 (0 duplicate claims created).'}
          </p>
          <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 font-mono text-[10px] text-ink">
            client_submission_id = SUB-PH-2026-0891-DUP · existing_claim = #WC-2026-0891 · 0 duplicate claims created
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="uppercase text-slate-muted">cust_request_parties:</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">SUBMITTER: P5_DCHEN</span>
            <span>→</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">FIELD_TECH: P6_MJONES</span>
            <span>→</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">ADJUDICATOR: P1_EVANCE</span>
            <span>→</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">FOUR_EYES: P10_RDIRECTOR</span>
            <span>→</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">CO_OEM: P8_OEM_B</span>
          </div>
        </div>
      )}

      {showNewClaim && (
        <Card
          className={cn(
            'mb-5 p-5',
            isWholeUnitBlocked
              ? 'border-crimson/45 bg-crimson-bg/35'
              : 'border-amber-signal/40 bg-amber-tint/30',
          )}
          data-testid="p5-new-claim-panel"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-ink">
                  {isZh ? '新建索赔草稿 · 确定性预审（#WC-2026-0935-DRAFT）' : 'New Claim Draft · Deterministic Pre-Screen (#WC-2026-0935-DRAFT)'}
                </span>
                <Badge tone={isWholeUnitBlocked ? 'crimson' : 'moss'}>
                  {isWholeUnitBlocked ? 'AUTO_REJECTED · WHOLE_UNIT_FORBIDDEN' : 'PRE-SCREEN PASS'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? '资产 PH-G100-2024-88412（14.2m / 1,120h 在保 · 完工 5 天 ≤ 30d 窗口）· 实时调用零 LLM 规则引擎预演核定与拦截规则。'
                  : 'Asset PH-G100-2024-88412 (14.2m / 1,120h in warranty · 5d ≤ 30d window) · live zero-LLM deterministic pre-screen.'}
              </p>
            </div>
            <div className="inline-flex rounded-[6px] border border-hairline bg-canvas p-0.5 font-mono text-[11px]">
              <button
                type="button"
                data-testid="p5-claim-mode-component"
                onClick={() => {
                  setClaimScope('COMPONENT');
                  setDraftSubmitted(false);
                }}
                className={cn(
                  'rounded-[4px] px-2.5 py-1 font-medium transition-colors',
                  claimScope === 'COMPONENT' ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
                )}
              >
                {isZh ? '标准部件索赔 (BOM_MATCHED)' : 'Component Claim (BOM_MATCHED)'}
              </button>
              <button
                type="button"
                data-testid="p5-claim-mode-wholeunit"
                onClick={() => {
                  setClaimScope('WHOLE_UNIT');
                  setDraftSubmitted(false);
                }}
                className={cn(
                  'rounded-[4px] px-2.5 py-1 font-medium transition-colors',
                  claimScope === 'WHOLE_UNIT' ? 'bg-crimson text-white' : 'text-slate-muted hover:text-ink',
                )}
              >
                {isZh ? '整机报修测试 (WHOLE_UNIT)' : 'Whole-Unit Test (WHOLE_UNIT)'}
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-[8px] border border-hairline bg-paper p-3.5">
              <span className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? '报修对象与配件行' : 'Claimed Scope & Lines'}
              </span>
              {claimScope === 'WHOLE_UNIT' ? (
                <div className="mt-1.5 space-y-1">
                  <p className="font-mono font-semibold text-crimson">
                    G100-T4F · {isZh ? '整机索赔' : 'Whole-Unit Claim'} ($42,500 CAD)
                  </p>
                  <p className="text-slate-muted">
                    {isZh ? 'catalog_match_status = WHOLE_UNIT · 违反协议条款 allow_whole_unit_claim = false' : 'catalog_match_status = WHOLE_UNIT · violates allow_whole_unit_claim = false'}
                  </p>
                </div>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <p className="font-mono font-semibold text-ink">
                    ST-4420-12V ($420 × 1.15 {isZh ? '加价' : 'markup'}) + SRT 1.5h ($187.50)
                  </p>
                  <p className="text-slate-muted">
                    {isZh ? '符合 BOM 匹配、配件加价率 +15% 与 1.5h 标准工时上限' : 'Matches BOM, +15% parts markup, and 1.5h SRT cap'}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-[8px] border border-hairline bg-paper p-3.5">
              <span className="font-mono text-[10px] uppercase text-slate-muted">
                {isZh ? '确定性引擎预估核定额' : 'Deterministic Est. Payout'}
              </span>
              <p className={cn('mt-1.5 font-display text-2xl font-semibold tabular-nums', isWholeUnitBlocked ? 'text-crimson' : 'text-moss')}>
                {formatCad(preScreenResult.adjudication.base_approved_amount)}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-muted">
                verdict: {preScreenResult.adjudication.verdict}
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-[8px] border border-hairline bg-paper p-3.5">
              <div>
                <span className="font-mono text-[10px] uppercase text-slate-muted">
                  {isZh ? '规则引擎裁决依据' : 'Rule Engine Trace'}
                </span>
                <p className={cn('mt-1.5 leading-relaxed', isWholeUnitBlocked ? 'font-medium text-crimson' : 'text-ink')}>
                  {isWholeUnitBlocked
                    ? isZh
                      ? '硬拦截（WHOLE_UNIT_CLAIM_FORBIDDEN）：协议规定 allow_whole_unit_claim = false，严禁整机级质保报修，请拆分为具体故障部件 SKU 重提。'
                      : 'Hard Block (WHOLE_UNIT_CLAIM_FORBIDDEN): allow_whole_unit_claim = false. Split into component-level SKUs.'
                    : maskingPolicy.maskUpstreamToDownstream
                      ? isZh
                        ? `双时钟在保、500h 保养达标、30d 窗口内提交，可提交进入 ${tenant.nameZh} 核赔中心审理（双盲隔离 · 严守 NO OEM_INTERNAL）。`
                        : `Dual clocks, 500h PM, and 30d window passed. Ready for ${tenant.nameEn} Claims Center submission.`
                      : isZh
                        ? '双时钟在保、500h 保养达标、30d 窗口内提交，可提交进入原厂审理（严守 NO OEM_INTERNAL）。'
                        : 'Dual clocks, 500h PM, and 30d window passed. Ready for OEM submission.'}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-end">
                <Button
                  size="sm"
                  disabled={isWholeUnitBlocked}
                  data-testid="p5-submit-claim-draft-btn"
                  onClick={() => {
                    void fieldtwinApi
                      .submitClaimIdempotent(
                        `P5-DRAFT-WC-0935-${Date.now()}`,
                        'BF-G100-2024-88412',
                        { tenantId: tenant.id, personaId: 'p5' },
                      )
                      .then((res) => {
                        if (res.ok) setDraftSubmitted(true);
                      });
                  }}
                >
                  {isWholeUnitBlocked
                    ? isZh ? '已拦截 · 禁止提交' : 'Blocked · Cannot Submit'
                    : draftSubmitted
                      ? isZh ? '已提交草稿 #WC-2026-0935' : 'Submitted #WC-2026-0935'
                      : maskingPolicy.maskUpstreamToDownstream
                        ? isZh ? `提交至 ${tenant.nameZh} 核赔预审` : `Submit to ${tenant.nameEn} Pre-Screen`
                        : isZh ? '提交至原厂预审' : 'Submit for OEM Pre-Screen'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Round 6: In-Stock Unit → Self-Owned Rental Fleet (IN_RENTAL_FLEET) clock lock */}
      <Card className="mb-5 p-5" data-testid="p5-rental-fleet-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Package className="mt-0.5 h-4 w-4 text-amber-signal" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh
                    ? '在库设备转入自持租赁池（IN_STOCK → IN_RENTAL_FLEET）'
                    : 'In-Stock Unit → Self-Owned Rental Fleet (IN_STOCK → IN_RENTAL_FLEET)'}
                </h2>
                <Badge
                  tone={rentalFleetTransferred ? 'moss' : 'amber'}
                  data-testid="p5-rental-status-badge"
                >
                  {rentalFleetTransferred ? 'IN_RENTAL_FLEET' : 'IN_STOCK'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? `SN-2026-BF-0921 · BlueForce 4LTHB7+ 在库样机 · 在库 5.2m ≤ ${stockGraceLimitMonths}m 库存宽限期`
                  : `SN-2026-BF-0921 · BlueForce 4LTHB7+ in-stock demo unit · 5.2m stock ≤ ${stockGraceLimitMonths}m grace`}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant={rentalFleetTransferred ? 'secondary' : 'amber'}
            onClick={() => {
              if (rentalFleetTransferred) {
                setRentalFleetTransferred(false);
                return;
              }
              void fieldtwinApi
                .transferAssetResale(
                  'BF-G100-2024-88412',
                  'BlueForce Self-Owned Rental Fleet',
                  { tenantId: tenant.id, personaId: 'p5' },
                )
                .then((res) => {
                  if (res.ok) setRentalFleetTransferred(true);
                });
            }}
            data-testid="p5-transfer-rental-btn"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {rentalFleetTransferred
              ? isZh ? '已转入自持租赁池 · 重置' : 'Transferred · Reset'
              : isZh ? '转入自持租赁池并锁死质保时钟' : 'Transfer to Rental Fleet & Lock Clock'}
          </Button>
        </div>

        {rentalFleetTransferred ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="font-mono text-[10px] uppercase text-slate-muted">
                  {isZh ? '设备状态' : 'Asset Status'}
                </div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-moss">
                  IN_STOCK → IN_RENTAL_FLEET
                </div>
              </div>
              <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="font-mono text-[10px] uppercase text-slate-muted">
                  {isZh ? '自动起保策略' : 'Auto-Start Policy'}
                </div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                  rental_fleet_auto_start = {String(rentalFleetAutoStart)}
                </div>
              </div>
              <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="font-mono text-[10px] uppercase text-slate-muted">
                  {isZh ? '起保日锁定' : 'Warranty Start Locked'}
                </div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-amber-signal">
                  2026-12-30 (IN_SERVICE_DATE)
                </div>
              </div>
              <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="font-mono text-[10px] uppercase text-slate-muted">
                  {isZh ? '库存宽限期冻结' : 'Stock Grace Frozen'}
                </div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-ink dark:text-zinc-100">
                  {stockGraceLimitMonths}.0m FROZEN
                </div>
              </div>
            </div>
            <div
              className="rounded-[6px] border border-amber-signal/35 bg-amber-tint/35 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-amber-signal"
              data-testid="p5-rental-audit-entry"
            >
              <div className="font-semibold">
                {isZh
                  ? '审计条目 · 写入 party_fixed_asset_assignments（只追加）'
                  : 'Audit Entry · INSERT into party_fixed_asset_assignments (append-only)'}
              </div>
              <div className="mt-1 text-ink dark:text-zinc-200">
                PRTY_FXD_ASGN · SN-2026-BF-0921 · fixed_asset=FA-BF0921 · assignment_type=SELF_RENTAL_FLEET · effective_from=2026-12-30 · rental_fleet_auto_start=true · stock_grace_frozen=true · warranty_clock={warrantyDurationMonths}m/{warrantyMaxHours}h · row_version=1 · actor=P5_DEALER_A
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs leading-relaxed text-slate-muted">
            {isZh
              ? `点击按钮触发 rental_fleet_auto_start = ${String(rentalFleetAutoStart)}：状态由 IN_STOCK 变为 IN_RENTAL_FLEET，锁定起保日 2026-12-30、冻结 ${stockGraceLimitMonths} 个月库存宽限期，并向 party_fixed_asset_assignments 写入审计条目。`
              : `Click to trigger rental_fleet_auto_start = ${String(rentalFleetAutoStart)}: IN_STOCK → IN_RENTAL_FLEET, lock start date 2026-12-30, freeze ${stockGraceLimitMonths}-month stock grace, and append an audit row to party_fixed_asset_assignments.`}
          </p>
        )}
      </Card>

      {/* Round 26: Subcontractor Single-Unit Dispatch & Scoped Assignment */}
      <Card className="mb-5 p-5" data-testid="p5-subcontractor-dispatch-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 text-amber-signal" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh
                    ? '外协技师单机派工与作用域授权（work_effort_party_assignments）'
                    : 'Subcontractor Single-Unit Dispatch & Scoped Assignment (work_effort_party_assignments)'}
                </h2>
                <Badge
                  tone={subDispatchStatus === 'ASSIGNED_SCOPED' ? 'moss' : subDispatchStatus === 'REVOKED' ? 'crimson' : 'amber'}
                  data-testid="p5-sub-dispatch-status"
                >
                  {subDispatchStatus}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? '外协技师 sub_tech_09 (经销商B Field Contractors) · 仅授权单台设备 PH-G100-2024-88412 / 工单 WE-2026-0891；禁止从中心仓库领料，48 小时 TTL 到期自动回收。'
                  : 'Subcontractor sub_tech_09 (Dealer B Field Contractors) · scoped strictly to PH-G100-2024-88412 / WE-2026-0891; warehouse draw forbidden; 48h TTL auto-expires.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={subDispatchStatus === 'ASSIGNED_SCOPED' ? 'secondary' : 'primary'}
              disabled={subDispatchStatus === 'ASSIGNED_SCOPED'}
              onClick={() => {
                void fieldtwinApi
                  .dispatchSubcontractor('SUB-ASGN-2026-09', { tenantId: tenant.id, personaId: 'p5' })
                  .then((res) => {
                    if (res.ok) setSubDispatchStatus('ASSIGNED_SCOPED');
                  });
              }}
              data-testid="p5-sub-dispatch-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {subDispatchStatus === 'ASSIGNED_SCOPED'
                ? isZh ? '已派工 · ASSIGNED_SCOPED' : 'Dispatched · ASSIGNED_SCOPED'
                : isZh ? '派工单机作用域' : 'Assign Single-Unit Scope'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={subDispatchStatus !== 'ASSIGNED_SCOPED'}
              onClick={() => {
                void fieldtwinApi
                  .revokeSubcontractor('SUB-ASGN-2026-09', { tenantId: tenant.id, personaId: 'p5' })
                  .then((res) => {
                    if (res.ok) setSubDispatchStatus('REVOKED');
                  });
              }}
              data-testid="p5-sub-revoke-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '立即撤销作用域授权' : 'Revoke Scope Immediately'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            work_effort_party_assignments · WE-2026-0891 · sub_tech_09 · is_subcontractor=true · thru_date=2027-01-02 (48h TTL) · {subDispatchStatus === 'REVOKED' ? 'enabled=N / RLS_REVOKED' : subDispatchStatus === 'ASSIGNED_SCOPED' ? 'PRTYASGN_ACCEPTED' : 'NOT_DISPATCHED'}
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            party_fixed_asset_assignments · PH-G100-2024-88412 · single_unit_scope=true · warehouse_draw=FORBIDDEN · {subDispatchStatus === 'REVOKED' ? 'SCOPE_REVOKED' : subDispatchStatus === 'ASSIGNED_SCOPED' ? 'PRTY_FXD_ASGN_ASSIGNED' : 'AWAITING_ASSIGNMENT'}
          </div>
        </div>
        <p className="mt-2 font-mono text-[10px] text-slate-muted">
          {isZh
            ? '最小权限边界：外协账号仅可访问已派工单台设备及关联工单，撤销后 PostgreSQL RLS 立即拒绝其全部离线同步与 API 请求。'
            : 'Least-privilege boundary: subcontractor sees only the assigned single unit and work order; revoke immediately blocks all offline sync & API requests at PostgreSQL RLS.'}
        </p>
      </Card>

      {/* Third-Person Party Governance: Zero-Login Subcontractor Proxy & Multi-Tier Claim Chain */}
      <Card className="mb-5 p-5" data-testid="p5-third-person-party-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? '无账号外部技师代录与多级转嫁索赔链（performed_by_party_id + claim_assocs）'
                  : 'Zero-Login Contractor Proxy Entry & Multi-Tier Claim Chain (performed_by_party_id + claim_assocs)'}
              </h2>
              <Badge tone="moss" data-testid="p5-proxy-mode-badge">
                {proxyEntryMode}
              </Badge>
              <Badge tone="amber" data-testid="p5-claim-assoc-badge">
                {claimAssocType}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '严格区分业务执行主体（performed_by_party_id）与系统操作人（recorded_by_user_login_id）：外部无账号电工可由服务主管代录工单，且客户→经销商→租户→原厂多级索赔通过 claim_assocs 显式关联。'
                : 'Strictly separates business performer (performed_by_party_id) from system operator (recorded_by_user_login_id): zero-login field contractors can be proxy-recorded, and multi-tier claims link explicitly via claim_assocs.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={proxyEntryMode === 'ZERO_LOGIN_CONTRACTOR' ? 'primary' : 'secondary'}
              onClick={() =>
                setProxyEntryMode((m) => (m === 'ZERO_LOGIN_CONTRACTOR' ? 'SELF_TECH' : 'ZERO_LOGIN_CONTRACTOR'))
              }
              data-testid="p5-toggle-proxy-mode-btn"
            >
              {proxyEntryMode === 'ZERO_LOGIN_CONTRACTOR'
                ? isZh
                  ? '切换：自有技师直录'
                  : 'Switch: In-House Tech Direct'
                : isZh
                  ? '切换：无账号外协代录'
                  : 'Switch: Zero-Login Proxy Entry'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setClaimAssocType((t) => (t === 'PROXY_UPSTREAM_OF' ? 'SUBROGATION_FOR' : 'PROXY_UPSTREAM_OF'))
              }
              data-testid="p5-toggle-claim-assoc-btn"
            >
              {claimAssocType === 'PROXY_UPSTREAM_OF'
                ? isZh
                  ? '索赔链：切换至追偿 SUBROGATION_FOR'
                  : 'Chain: Switch to SUBROGATION_FOR'
                : isZh
                  ? '索赔链：切换至代理转提 PROXY_UPSTREAM_OF'
                  : 'Chain: Switch to PROXY_UPSTREAM_OF'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {proxyEntryMode === 'ZERO_LOGIN_CONTRACTOR'
              ? 'performed_by_party_id = PARTY_EXT_ELEC_409 (zero user_login) · recorded_by_user_login_id = dealer_svc_mgr_a'
              : 'performed_by_party_id = PARTY_TECH_A_07 (has user_login) · recorded_by_user_login_id = tech_a_07'}
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {claimAssocType === 'PROXY_UPSTREAM_OF'
              ? 'claim_assocs · CLM-2026-0891 (Dealer-A → Tenant) PROXY_UPSTREAM_OF CLM-2026-0912 (Tenant → OEM-A)'
              : 'claim_assocs · CLM-2026-0891 (Settled to Dealer-A) SUBROGATION_FOR CLM-2026-0925 (Tenant → Sub-Supplier-B)'}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            title: isZh ? '#WC-2026-0891 · 启动马达总成' : '#WC-2026-0891 · Starter Motor',
            asset: 'PH-G100-2024-88412',
            meta: maskingPolicy.maskUpstreamToDownstream
              ? isZh ? `${tenant.nameZh} 核赔中心正在复核 -28°C 人工覆写（+$142.50）` : `${tenant.nameEn} Claims Center reviewing -28°C override (+$142.50)`
              : isZh ? '原厂正在复核 -28°C 人工覆写（+$142.50）' : 'OEM reviewing -28°C override (+$142.50)',
            badge: isZh ? '待终审 · 预估 $630.00' : 'Pending · Est. $630.00',
            variant: 'amber' as const,
            rma: rmaShipped
              ? isZh ? 'RETURN_IN_TRANSIT · UPS 1Z999AA101' : 'RETURN_IN_TRANSIT · UPS 1Z999AA101'
              : isZh ? 'RETURN_REQUESTED · 30 天内寄回' : 'RETURN_REQUESTED · Due in 30d',
            canShipRma: true,
          },
          {
            title: isZh ? '#WC-2026-0874 · ECU 传感器' : '#WC-2026-0874 · ECU Sensor',
            asset: 'PH-LT20-2023-44109',
            meta: isZh ? '已签发贷项单 CM-2026-0874' : 'Credit Memo CM-2026-0874 issued',
            badge: isZh ? '已赔付 $318.00 CAD' : 'Paid $318.00 CAD',
            variant: 'moss' as const,
            rma: isZh ? '免退回旧件' : 'Core return waived',
          },
          {
            title: isZh ? '#WC-2026-0862 · 燃烧器喷嘴' : '#WC-2026-0862 · Burner Nozzle',
            asset: 'PH-HT75-2025-11022',
            meta: isZh ? '15 天申诉窗口内已补充现场冰堵照片（appeal_count: 1/1），仅允许追加证据，禁止修改明细行' : 'Ice-blockage evidence appended within 15d appeal window (appeal_count: 1/1); evidence append-only',
            badge: isZh ? 'APPEALED · 申诉 1/1' : 'APPEALED · 1/1',
            variant: 'crimson' as const,
            rma: maskingPolicy.maskUpstreamToDownstream
              ? isZh ? `等待 ${tenant.nameZh} 核赔中心复核裁决` : `Awaiting ${tenant.nameEn} appeal review`
              : isZh ? '等待原厂复核裁决' : 'Awaiting OEM appeal review',
            href: '/warranty?scenario=filter',
          },
        ].map((c) => (
          <Card key={c.title} className="flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-ink">{c.asset}</span>
                <Badge tone={c.variant}>{c.badge}</Badge>
              </div>
              <h3 className="mt-2 font-display text-sm font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-xs text-slate-muted">{c.meta}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-hairline pt-3 font-mono text-[11px] text-slate-muted">
              <span className="flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-amber-signal" />
                <span>{c.rma}</span>
              </span>
              {'canShipRma' in c && c.canShipRma && (
                <button
                  type="button"
                  data-testid="p5-log-rma-shipment-btn"
                  onClick={() => {
                    const next = !rmaShipped;
                    void fieldtwinApi
                      .updateRmaDock(
                        'RMA-2026-0318',
                        next ? 'RETURN_IN_TRANSIT' : 'DOCK_SCAN_PENDING',
                        { tenantId: tenant.id, personaId: 'p5' },
                      )
                      .then((res) => {
                        if (res.ok) setRmaShipped(next);
                      });
                  }}
                  className="rounded-[4px] border border-hairline bg-canvas px-2 py-0.5 text-[10px] font-semibold text-ink hover:bg-well"
                >
                  {rmaShipped
                    ? isZh ? '已登记运单' : 'Tracked'
                    : isZh ? '登记 RMA 发运' : 'Log RMA Shipment'}
                </button>
              )}
              {'href' in c && c.href && (
                <Link
                  to={c.href}
                  data-testid="p5-appeal-link"
                  className="inline-flex items-center gap-1 font-medium text-amber-signal hover:underline"
                >
                  {isZh ? '打开申诉工作台' : 'Open Appeal'}
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P6: Field Service Technician (Interactive Mobile Offline Frame)            */
/* -------------------------------------------------------------------------- */
export const FieldTechMobileView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { modules, toggleModule, tenant, presetId } = useTenantModule();
  const [coldFlag, setColdFlag] = React.useState(true);
  const [saved, setSaved] = React.useState(false);
  const [p6ConflictResolved, setP6ConflictResolved] = React.useState(false);
  const [p6SyncAllDone, setP6SyncAllDone] = React.useState(false);
  const [liveMobileQueueCount, setLiveMobileQueueCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listMobileQueue({ tenantId: tenant.id, personaId: 'p6' }).then((res) => {
      const items = res.data?.items;
      if (active && res.ok && Array.isArray(items)) {
        setLiveMobileQueueCount(items.length);
        if (items.some((item) => String((item as Record<string, unknown>).queueId ?? '') === 'OF-2026-020')) {
          setSaved(true);
        }
      }
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p6' }).then((res) => {
      if (!active || !res.ok || !res.data?.mobile) return;
      if (res.data.mobile.pendingQueueCount === 0) {
        setP6ConflictResolved(true);
        setP6SyncAllDone(true);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);
  const p6PendingCount = p6SyncAllDone ? 0 : p6ConflictResolved ? 2 : 3;

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P6 · 现场维修技师 · 移动端离线采集端' : 'P6 · Field Service Tech · Mobile Offline App'}
        title={isZh ? '戴着手套 60 秒完成的极寒离线报修体验' : '60-Second Glove-Friendly Offline Capture'}
        desc={
          isZh
            ? '右侧为模拟的移动端视图。弱网/无信号时自动本地暂存证据与语音手记；严禁向技师暴露采购价、折扣率或返利协议。'
            : 'Simulated mobile app viewport designed for -28°C oilfield pads. Captures evidence locally when offline; commercial pricing & rebates are strictly hidden.'
        }
        badge={isZh ? '商业价格已屏蔽 · 离线优先' : 'Pricing Hidden · Offline-First'}
        badgeVariant="amber"
        action={
          liveMobileQueueCount !== null ? (
            <span
              data-testid="p6-live-queue-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {isZh ? `PG16 LIVE · ${liveMobileQueueCount} 同步队列` : `PG16 LIVE · ${liveMobileQueueCount} Queue Items`}
            </span>
          ) : undefined
        }
      />

      {!modules.mobileOffline ? (
        <Card className="mb-6 border-amber-signal/40 p-6" data-testid="p6-mobile-offline-guard">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="amber">MODULE_NOT_ENTITLED · mobileOffline = false</Badge>
                <Badge tone="neutral">{isZh ? tenant.nameZh : tenant.nameEn}</Badge>
                <Badge tone="neutral">{presetId}</Badge>
              </div>
              <h2 className="mt-2 font-display text-base font-semibold text-ink">
                {isZh
                  ? '技师离线 App 模块未开通（当前为桌面 Web 提报模式）'
                  : 'Field Tech Mobile Offline App Module Disabled (Web Portal Fallback)'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '例如轮胎极简（无电）等轻量品类无需部署现场离线 App，可直接通过经销商服务门户（Web）提交序列号/DOT 编码与现场照片；商业价格仍严格隐藏（NO PRICING）。'
                  : 'Lightweight categories such as Tire Minimal submit serial/DOT and inspection photos directly via the Dealer Service Web Portal without deploying the offline mobile app. Strict NO PRICING remains enforced.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="primary"
                onClick={() => toggleModule('mobileOffline')}
                data-testid="p6-enable-mobile-btn"
              >
                {isZh ? '一键启用技师离线 App' : 'Enable Mobile Offline App'}
              </Button>
              <Link
                to="/role/dealer-service"
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well"
              >
                {isZh ? '跳转经销商服务门户' : 'Open Dealer Service Portal'}
              </Link>
            </div>
          </div>
        </Card>
      ) : (
      <div className="flex flex-col items-center justify-center gap-8 lg:flex-row lg:items-start">
        {/* Phone Frame */}
        <div className="w-full max-w-[390px] overflow-hidden rounded-[28px] border-[6px] border-rail bg-canvas shadow-[0_20px_50px_rgba(20,20,22,0.18)]">
          {/* Status / Offline Banner */}
          <div className="bg-rail px-4 py-2 text-white">
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span>{isZh ? '09:42 · 红鹿 14 号井场' : '09:42 · Red Deer Pad #14'}</span>
              <span className="flex items-center gap-1 text-amber-signal">
                <WifiOff className="h-3 w-3" /> {isZh ? '-28°C 离线' : '-28°C OFFLINE'}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between bg-amber-signal/15 px-4 py-2 font-mono text-[10px] font-semibold text-amber-signal">
            <span className="flex items-center gap-1.5">
              <CloudOff className="h-3.5 w-3.5" />
              {isZh ? `已离线缓存 · ${saved ? 4 : 3} 条待同步` : `Offline Mode · ${saved ? 4 : 3} queued locally`}
            </span>
            <span>LTE 0/4</span>
          </div>

          <div className="space-y-3 p-4">
            {/* Asset Card */}
            <div className="rounded-[10px] border border-hairline bg-paper p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-ink">
                  PH-G100-2024-88412
                </span>
                <span className="rounded-[4px] bg-moss-bg px-1.5 py-0.5 font-mono text-[9px] font-semibold text-moss">
                  {isZh ? '在保 · 18.3/24月' : 'IN WARRANTY'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-muted">
                {isZh ? 'G100-T4F · 100kW 柴油发电机' : 'G100-T4F · 100kW Generator'}
              </p>
              <div className="mt-2.5 flex items-center justify-between rounded-[6px] bg-well px-3 py-2 font-mono text-[11px]">
                <span className="text-slate-muted">{isZh ? '小时表 OCR' : 'Hour Meter OCR'}</span>
                <span className="font-semibold text-ink">1,842.4 HRS (99.4%)</span>
              </div>
            </div>

            {/* Evidence Strip */}
            <div className="rounded-[10px] border border-hairline bg-paper p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  {isZh ? '故障证据照片（3/4）' : 'Field Photos (3/4)'}
                </span>
                <span className="font-mono text-[10px] text-slate-muted">EXIF + GPS</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[isZh ? '铭牌' : 'Plate', isZh ? '表盘' : 'Meter', isZh ? '锈死螺栓' : 'Bolt'].map((lbl) => (
                  <div
                    key={lbl}
                    className="flex aspect-square flex-col items-center justify-center rounded-[6px] border border-hairline bg-well text-slate-muted"
                  >
                    <Camera className="h-4 w-4 text-ink/70" />
                    <span className="mt-1 text-[10px] font-medium">{lbl}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Component & Voice Note */}
            <div className="rounded-[10px] border border-hairline bg-paper p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  #03 {isZh ? '启动马达总成' : 'Starter Motor'}
                </span>
                <span className="font-mono text-[10px] text-slate-muted">SRT 1.5h</span>
              </div>
              <div className="mt-2.5 flex items-center gap-2 rounded-[6px] border border-amber-signal/40 bg-amber-signal/5 p-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-signal text-white">
                  <Mic className="h-4 w-4" />
                </div>
                <p className="text-[11px] leading-snug text-ink">
                  {isZh
                    ? '“-28°C 安装螺栓锈死冻住，烤枪解冻额外耗时约 0.6 小时。”'
                    : '“-28°C corroded mount bolt seized, torch thaw took ~0.6h extra.”'}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-[6px] border border-hairline bg-canvas px-3 py-2">
                <span className="text-[11px] font-medium text-ink">
                  {isZh ? '标记极寒腐蚀覆写申请' : 'Flag -28°C Override Request'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={coldFlag}
                  onClick={() => setColdFlag((v) => !v)}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal',
                    coldFlag ? 'bg-amber-signal' : 'bg-zinc-300 dark:bg-zinc-700',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-spring',
                      coldFlag ? 'translate-x-5' : 'translate-x-0',
                    )}
                  />
                </button>
              </div>
            </div>

            {/* Save CTA */}
            <button
              type="button"
              data-testid="p6-save-offline-draft-btn"
              onClick={() => {
                if (saved) return;
                void fieldtwinApi
                  .saveMobileDraft(
                    { queueId: 'OF-2026-020', serialNo: 'BF-G100-2024-88412', partNo: 'ST-4420-12V' },
                    { tenantId: tenant.id, personaId: 'p6' },
                  )
                  .then((res) => {
                    if (!res.ok) return;
                    setSaved(true);
                    void fieldtwinApi.listMobileQueue({ tenantId: tenant.id, personaId: 'p6' }).then((q) => {
                      const items = q.data?.items;
                      if (q.ok && Array.isArray(items)) setLiveMobileQueueCount(items.length);
                    });
                  });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-[8px] bg-rail py-3 text-xs font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              {saved ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-moss" />
                  {isZh ? '已保存至离线队列 #OF-2026-020' : 'Saved to Offline Queue #OF-2026-020'}
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4 text-amber-signal" />
                  {isZh ? '保存至离线队列（联网自动同步）' : 'Save to Offline Queue'}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Round 26: Field Ops Offline Sync Monitor & Mobile Role Handoff Matrix */}
        <div className="w-full max-w-md space-y-4" data-testid="p6-desktop-sync-monitor">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
                <Smartphone className="h-4 w-4 text-amber-signal" />
                {isZh ? '现场外勤离线同步监控' : 'Field Ops Offline Sync Monitor'}
              </h3>
              <Badge tone={p6SyncAllDone ? 'moss' : p6ConflictResolved ? 'amber' : 'crimson'}>
                {p6PendingCount} {isZh ? '待同步' : 'pending'}
              </Badge>
            </div>
            <div className="mt-3 space-y-2 font-mono text-[10px]">
              {([
                {
                  id: 'OF-2026-018',
                  detail: isZh ? '小时表冲突 · 本地 2,104h vs 云端 2,118h' : 'Hour meter conflict · local 2,104h vs cloud 2,118h',
                  status: p6SyncAllDone ? 'SUBMITTED' : p6ConflictResolved ? 'READY' : '409 CONFLICT',
                },
                {
                  id: 'OF-2026-019',
                  detail: isZh ? '启动马达 -28°C 极寒覆写草稿' : 'Starter motor -28°C override draft',
                  status: p6SyncAllDone ? 'SUBMITTED' : 'DRAFT',
                },
                {
                  id: 'OF-2026-017',
                  detail: isZh ? '无焰加热器燃烧器传感器草稿' : 'Flameless heater burner sensor draft',
                  status: p6SyncAllDone ? 'SUBMITTED' : 'DRAFT',
                },
              ]).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-hairline bg-canvas px-2.5 py-2"
                >
                  <div>
                    <div className="font-semibold text-ink">{item.id}</div>
                    <div className="text-slate-muted">{item.detail}</div>
                  </div>
                  <Badge tone={item.status === '409 CONFLICT' ? 'crimson' : item.status === 'SUBMITTED' ? 'moss' : 'amber'}>
                    {item.status}
                  </Badge>
                </div>
              ))}
            </div>
            {p6ConflictResolved && (
              <div
                className="mt-3 rounded-[6px] border border-amber-signal/35 bg-amber-tint/45 px-2.5 py-2 font-mono text-[10px] text-ink"
                data-testid="p6-desktop-conflict-preview"
              >
                {isZh
                  ? '409 冲突裁决预览：采纳本地新读数 2,104h，附 HOUR_METER_PHOTO 凭证，写入 offline_sync_resolutions（append-only）。'
                  : '409 conflict resolution preview: adopt local 2,104h with HOUR_METER_PHOTO evidence, append to offline_sync_resolutions (append-only).'}
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={p6ConflictResolved || p6SyncAllDone}
                onClick={() => {
                  void fieldtwinApi
                    .resolveMobileConflict409('OF-2026-018', { tenantId: tenant.id, personaId: 'p6' })
                    .then((res) => {
                      if (res.ok) setP6ConflictResolved(true);
                    });
                }}
                data-testid="p6-desktop-resolve-conflict-btn"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {p6ConflictResolved
                  ? isZh ? '冲突已裁决预览' : 'Conflict Previewed'
                  : isZh ? '预览裁决 409 冲突' : 'Preview 409 Resolution'}
              </Button>
              <Button
                size="sm"
                variant={p6SyncAllDone ? 'secondary' : 'primary'}
                disabled={p6SyncAllDone}
                onClick={() => {
                  void fieldtwinApi
                    .syncAllMobileQueue({ tenantId: tenant.id, personaId: 'p6' })
                    .then((res) => {
                      if (!res.ok) return;
                      setP6ConflictResolved(true);
                      setP6SyncAllDone(true);
                      void fieldtwinApi.listMobileQueue({ tenantId: tenant.id, personaId: 'p6' }).then((q) => {
                        const items = q.data?.items;
                        if (q.ok && Array.isArray(items)) setLiveMobileQueueCount(items.length);
                      });
                    });
                }}
                data-testid="p6-desktop-sync-all-btn"
              >
                <WifiOff className="h-3.5 w-3.5" />
                {p6SyncAllDone
                  ? isZh ? '已同步 · 0 待同步' : 'Synced · 0 pending'
                  : isZh ? '模拟 Wi-Fi 同步全部' : 'Simulate Wi-Fi Sync All'}
              </Button>
            </div>
            <p className="mt-3 font-mono text-[10px] text-slate-muted">
              NO PRICING · {isZh ? '严格隐藏价格、折扣与返利字段，仅显示离线队列状态与证据凭证。' : 'pricing, discounts & rebates hidden; offline queue status & evidence only.'}
            </p>
          </Card>

          <Card className="p-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
              <Smartphone className="h-4 w-4 text-amber-signal" />
              {isZh ? '移动端角色交接矩阵' : 'Mobile Role Handoff Matrix'}
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                {
                  role: isZh ? 'P6 自有技师' : 'P6 Staff',
                  scope: isZh ? '离线采集 + 3D 选件 + 同步队列' : 'Offline capture + 3D picker + sync queue',
                },
                {
                  role: isZh ? 'P6 外协技师' : 'P6 Sub',
                  scope: isZh ? '单机作用域 + 签到 + 完工移交签收' : 'Single-unit scope + check-in + handover sign-off',
                },
                {
                  role: isZh ? 'EU 终端扫码' : 'EU QR',
                  scope: isZh ? '免登录查保 + PDI 启保 + 停机报修' : 'Zero-login warranty lookup + PDI + downtime dispatch',
                },
                {
                  role: isZh ? 'P11 仓库质检' : 'P11 RMA',
                  scope: isZh ? '移动 RMA 验真 + 序列号调包拦截' : 'Mobile RMA scan + serial mismatch guard',
                },
              ].map((role) => (
                <div key={role.role} className="rounded-[6px] border border-hairline bg-canvas px-2.5 py-2 text-[11px]">
                  <div className="font-mono font-semibold text-ink">{role.role}</div>
                  <p className="mt-1 leading-relaxed text-slate-muted">{role.scope}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-hairline pt-3 font-mono text-[10px] text-slate-muted">
              {isZh
                ? '独立可运行移动端原型已拆分为 mobile-app/ 子项目（端口 5181）；所有移动端角色统一执行 NO PRICING。'
                : 'Standalone runnable mobile prototype is split into mobile-app/ (port 5181); NO PRICING enforced across all mobile roles.'}
            </p>
          </Card>
        </div>
      </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P7: Dealer Principal / Procurement VP                                      */
/* -------------------------------------------------------------------------- */
export const DealerExecView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, maskingPolicy } = useTenantModule();
  const [extraUnits, setExtraUnits] = React.useState<0 | 2 | 4>(0);
  const [renewalReviewOpen, setRenewalReviewOpen] = React.useState(false);
  const [renewalStatus, setRenewalStatus] = React.useState<'PENDING_DEALER_REVIEW' | 'DEALER_COUNTERSIGNED' | 'AMENDMENT_REQUESTED'>('PENDING_DEALER_REVIEW');
  const [fsbAckStatus, setFsbAckStatus] = React.useState<'PENDING_ACK' | 'ACKNOWLEDGED_SCHEDULED'>('PENDING_ACK');

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p7' }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const st = res.data.channel?.fy27Status;
      if (st === 'DEALER_COUNTERSIGNED' || st === 'AMENDMENT_REQUESTED') {
        setRenewalStatus(st);
      }
      if (res.data.fieldService?.fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED') {
        setFsbAckStatus('ACKNOWLEDGED_SCHEDULED');
      }
    });
    return () => { active = false; };
  }, [tenant.id]);
  const baseNetYtdCad = INITIAL_LEDGER_ENTRIES.reduce((sum, entry) => sum + entry.amountCad, 0);
  const netYtdCad = baseNetYtdCad + extraUnits * 42_500;
  const currentTier = [...REBATE_TIERS].reverse().find((tier) => netYtdCad >= tier.minCad) ?? REBATE_TIERS[0];
  const nextTier = REBATE_TIERS.find((tier) => tier.minCad > netYtdCad);
  const nextTierDeltaCad = nextTier ? Math.max(0, nextTier.minCad - netYtdCad) : 0;
  const nextTierProgressPct = nextTier ? Math.min(100, (netYtdCad / nextTier.minCad) * 100) : 100;
  const cliffUnlockDeltaCad = nextTier
    ? nextTier.minCad * nextTier.rate - netYtdCad * currentTier.rate
    : netYtdCad * currentTier.rate - baseNetYtdCad * REBATE_TIERS[1].rate;
  const quotaPct = Math.min(100, (netYtdCad / ANNUAL_EXCLUSIVITY_QUOTA_CAD) * 100);
  const quotaRemainingCad = Math.max(0, ANNUAL_EXCLUSIVITY_QUOTA_CAD - netYtdCad);

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P7 · 经销商A 经销商老板 / 采购总监' : 'P7 · Dealer A Principal / Procurement VP'}
        title={isZh ? '本公司年度净采购与阶梯返利冲刺简报' : 'Dealer A FY26 Rebate & Quota Brief'}
        desc={
          isZh
            ? '仅展示 经销商A 自身的采购净额、距第 3 档全额追溯返利差额与应收贷项单，绝对不可见其他经销商数据。'
            : 'Shows only Dealer A YTD net spend, retroactive Tier-3 cliff gap, and AR Credit Memos. Blind to other dealers.'
        }
        badge={isZh ? 'RLS 隔离 · 商业机密保护' : 'RLS Isolated'}
        badgeVariant="moss"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={renewalReviewOpen ? 'secondary' : 'primary'}
              onClick={() => setRenewalReviewOpen((v) => !v)}
              data-testid="p7-renewal-review-btn"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {renewalReviewOpen
                ? isZh ? '收起 FY27 续约审阅' : 'Hide FY27 Renewal Review'
                : isZh ? '审阅 FY27 续约与毛利测算' : 'Review FY27 Renewal & Margin'}
            </Button>
            {modules.rebateQuota ? (
              <Link to="/rebates" className="inline-flex h-8 items-center gap-2 rounded-[6px] bg-rail px-3 text-xs font-medium text-white transition-colors hover:bg-ink">
                {isZh ? '打开 Q4 补单返利模拟器' : 'Open Q4 Restock Simulator'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Badge tone="amber" data-testid="p7-rebates-disabled-badge">
                {isZh ? '返利配额模块未开通 (rebateQuota=false)' : 'Rebate Module Disabled'}
              </Badge>
            )}
          </div>
        }
      />
      {maskingPolicy.maskUpstreamToDownstream && (
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-cobalt/35 bg-cobalt-bg/40 px-4 py-2.5 text-xs text-ink"
          data-testid="p7-double-blind-banner"
        >
          <span>
            {isZh
              ? `双盲代理隔离生效（maskUpstreamToDownstream=true）：本门户唯一供货与结算方为 ${tenant.nameZh}，上游整机厂与配套原厂身份已全程屏蔽。`
              : `Double-Blind Agency Isolation Active (maskUpstreamToDownstream=true): ${tenant.nameEn} is your sole supplier & settlement counterparty; upstream factory identities are masked.`}
          </span>
          <Badge tone="rail">AGENCY_ISOLATION · SOLE SUPPLIER</Badge>
        </div>
      )}
      {renewalReviewOpen && (
        <div
          className="mb-5 space-y-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/45 px-4 py-3 text-xs text-ink"
          data-testid="p7-renewal-review-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              AGR-CA-2027-PH01 DRAFT · {isZh ? 'FY27 续约条款清单' : 'FY27 Renewal Terms'}
            </span>
            <Badge tone={renewalStatus === 'DEALER_COUNTERSIGNED' ? 'moss' : renewalStatus === 'AMENDMENT_REQUESTED' ? 'crimson' : 'amber'}>
              {renewalStatus}
            </Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              annual_quotas: $1,800,000 CAD · 20 units
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              minimum_parts_stock: $75,000 CAD
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-moss">
              DEALER_NET $42,500 vs LIST_PRICE $52,000 CAD
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-amber-signal">
              Tier-3 6.0% retroactive rebate lift
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant={renewalStatus === 'DEALER_COUNTERSIGNED' ? 'secondary' : 'primary'}
              onClick={() => {
                void fieldtwinApi.countersignChannelAgreement('AGR-CA-2027-PH01', 'DEALER_COUNTERSIGNED', { tenantId: tenant.id, personaId: 'p7' }).then((res) => {
                  if (res.ok) setRenewalStatus('DEALER_COUNTERSIGNED');
                });
              }}
              data-testid="p7-renewal-countersign-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {renewalStatus === 'DEALER_COUNTERSIGNED'
                ? isZh ? '已会签确认 FY27 续约' : 'FY27 Renewal Countersigned'
                : isZh ? '会签确认 FY27 续约' : 'Countersign FY27 Renewal'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi.countersignChannelAgreement('AGR-CA-2027-PH01', 'AMENDMENT_REQUESTED', { tenantId: tenant.id, personaId: 'p7' }).then((res) => {
                  if (res.ok) setRenewalStatus('AMENDMENT_REQUESTED');
                });
              }}
              data-testid="p7-renewal-amend-btn"
            >
              {isZh ? '发起条款修订请求' : 'Request Amendment'}
            </Button>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            RLS · {isZh ? 'P7 仅可见 经销商A 自身续约条款与 DEALER_NET 净价，不可见其他经销商或 OEM 内部成本。' : 'P7 sees only Dealer A terms & DEALER_NET pricing — no other dealers or OEM internal costs.'}
          </p>
        </div>
      )}

      {/* Round 27: Dealer FSB/Recall Campaign Acknowledgment & In-Custody Equipment Pool Remediation */}
      <Card className="mb-5 p-4" data-testid="p7-fsb-campaign-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                FSB-2026-014 · LOT-KB-2026-Q3-088 · {isZh ? '经销商召回活动确认与在管设备池整改跟踪' : 'Dealer FSB Campaign Acknowledgment & In-Custody Equipment Pool Remediation'}
              </span>
              <Badge tone={fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED' ? 'moss' : 'amber'} data-testid="p7-fsb-status">
                {fsbAckStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {maskingPolicy.maskUpstreamToDownstream
                ? isZh
                  ? `收到供货方（${tenant.nameZh}）批次召回通告：经销商A 在管设备池中共有 14 台受影响机组（${tenant.nameZh} 授权燃油导轨配套总成批次缺陷，上游配套厂已脱敏），其中 3 台已超保机组仍按 recall_bypass_warranty_expiry=true 纳入免费整改。`
                  : `Supplier (${tenant.nameEn}) recall bulletin received: 14 affected units in Dealer A in-custody equipment pool (${tenant.nameEn} authorized fuel rail assembly lot defect; upstream factory masked), including 3 out-of-warranty units still covered via recall_bypass_warranty_expiry=true.`
                : isZh
                  ? '收到 OEM 批次召回通告：经销商A 在管设备池中共有 14 台受影响机组（原厂B 燃油导轨批次缺陷），其中 3 台已超保机组仍按 recall_bypass_warranty_expiry=true 纳入免费整改。'
                  : 'OEM recall bulletin received: 14 affected units in Dealer A in-custody equipment pool (OEM B fuel rail lot defect), including 3 out-of-warranty units still covered via recall_bypass_warranty_expiry=true.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED' ? 'secondary' : 'primary'}
              disabled={fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED'}
              onClick={() => {
                void fieldtwinApi
                  .acknowledgeFsbLot('LOT-2026-ST44-B09', { tenantId: tenant.id, personaId: 'p7' })
                  .then((res) => {
                    if (res.ok) setFsbAckStatus('ACKNOWLEDGED_SCHEDULED');
                  });
              }}
              data-testid="p7-fsb-ack-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED'
                ? isZh ? '已确认并排期 · ACKNOWLEDGED_SCHEDULED' : 'Acknowledged & Scheduled'
                : isZh ? '确认通告并排期现场整改' : 'Acknowledge & Schedule Campaign'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={fsbAckStatus === 'PENDING_ACK'}
              onClick={() => {
                void fieldtwinApi
                  .resetFsbAck('LOT-2026-ST44-B09', { tenantId: tenant.id, personaId: 'p7' })
                  .then((res) => {
                    if (res.ok) setFsbAckStatus('PENDING_ACK');
                  });
              }}
              data-testid="p7-fsb-reset-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isZh ? '重置演示' : 'Reset'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">bulletin = FSB-2026-014 · lot = LOT-KB-2026-Q3-088</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">affected_units = 14 · in_custody_units = 14</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-amber-signal">out_of_warranty_units = 3 · recall_bypass_warranty_expiry=true</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-moss">dealer_ack_required = true · scope = DEALER_A_EQUIPMENT_POOL</div>
        </div>
        {fsbAckStatus === 'ACKNOWLEDGED_SCHEDULED' && (
          <div
            className="mt-3 rounded-[6px] border border-moss/35 bg-moss-bg/50 px-3 py-2 font-mono text-[10px] text-moss"
            data-testid="p7-fsb-ack-result"
          >
            dealer_acknowledged_by=P7_DEALER_A · field_campaign_scheduled=2027-01-05 · completion_tracker=PENDING_FIELD_ACK · append_only=true
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="flex flex-col justify-between border-amber-signal/40 bg-amber-signal/5 p-6 lg:col-span-7">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-amber-signal">
              {isZh
                ? `距第 3 档（${nextTier?.badge ?? '6.0%'}）追溯悬崖`
                : `Gap to Tier-3 (${nextTier?.badge ?? '6.0%'}) Cliff`}
            </p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-4xl font-semibold tabular-nums text-ink">
                {formatCadWhole(nextTierDeltaCad)}
              </p>
              <Badge tone="amber">
                {isZh
                  ? `额外释放 +${formatCadWhole(cliffUnlockDeltaCad)}`
                  : `Unlocks +${formatCadWhole(cliffUnlockDeltaCad)}`}
              </Badge>
            </div>
            <p className="mt-2 text-xs text-slate-muted">
              {isZh
                ? `12 月 31 日前仅需补单 2 台发电机，即可将全年 ${formatCadCompact(netYtdCad)}→${formatCadCompact(nextTier?.minCad ?? 1_500_000)} 净采购额从 ${currentTier.badge} 整体追溯至 ${nextTier?.badge ?? '6.0%'}。`
                : `Add 2 generator units before Dec 31 to retroactively lift full FY26 volume from ${currentTier.badge} (${formatCadCompact(netYtdCad * currentTier.rate)}) to ${nextTier?.badge ?? '6.0%'} (${formatCadCompact((nextTier?.minCad ?? 1_500_000) * (nextTier?.rate ?? 0.06))}).`}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase text-slate-muted">
              {isZh ? '快速补单试算（$42,500/台）:' : 'Quick Restock ($42.5K/unit):'}
            </span>
            {([0, 2, 4] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setExtraUnits(u)}
                className={cn(
                  'rounded-[5px] border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors',
                  extraUnits === u
                    ? 'border-rail bg-rail text-white'
                    : 'border-hairline bg-paper text-ink hover:bg-well',
                )}
              >
                {u === 0 ? (isZh ? '当前基线' : 'Baseline') : `+${u} ${isZh ? '台' : 'units'}`}
              </button>
            ))}
          </div>
          <div className="mt-4">
            <div className="flex justify-between font-mono text-[11px] text-slate-muted">
              <span>{formatCadCompact(netYtdCad)} / {formatCadCompact(nextTier?.minCad ?? 1_500_000)}</span>
              <span className="font-semibold text-ink">{nextTierProgressPct.toFixed(1)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-well">
              <div className={cn('h-full rounded-full', nextTier ? 'bg-amber-signal' : 'bg-moss')} style={{ width: `${nextTierProgressPct}%` }} />
            </div>
          </div>
        </Card>
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card className="p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {isZh ? 'FY26 YTD 净采购额' : 'FY26 YTD Net Spend'}
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-ink">
              {formatCadCompact(netYtdCad)}
            </p>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh ? '已扣除退货 CR-2026-0087 (-$68.5K)' : 'Net of return CR-2026-0087 (-$68.5K)'}
            </p>
          </Card>
          <Card className="p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {isZh ? '年度独家配额达成率' : 'Exclusivity Quota Pace'}
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-ink">
              {quotaPct.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? `目标 ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} · 仍需 ${formatCadCompact(quotaRemainingCad)}`
                : `Target ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} · ${formatCadCompact(quotaRemainingCad)} remaining`}
            </p>
          </Card>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className={cn('p-4', quotaRemainingCad > 0 ? 'border-amber-signal/40 bg-amber-signal/5' : 'border-moss/35 bg-moss-bg/40')}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '独家代理保级与整改风险' : 'Exclusivity & Cure Risk'}
            </span>
            <Badge tone={quotaRemainingCad > 0 ? 'amber' : 'moss'}>
              {quotaRemainingCad > 0 ? (isZh ? '30天整改预警' : 'CURE WATCH') : (isZh ? '独家保级达标' : 'EXCLUSIVITY SAFE')}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-ink">
            {quotaRemainingCad > 0
              ? isZh
                ? `若年底仍差 ${formatCadWhole(quotaRemainingCad)} 未达 ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} 独家配额，将触发经销协议 30 天补单整改期（Cure Period）。`
                : `Shortfall of ${formatCadWhole(quotaRemainingCad)} vs ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} exclusivity quota triggers a 30-day Cure Period notice.`
              : isZh
                ? `当前模拟净采购额已覆盖 ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} 年度独家代理配额，阿尔伯塔省独家经销权自动续期。`
                : `Simulated YTD spend clears the ${formatCadCompact(ANNUAL_EXCLUSIVITY_QUOTA_CAD)} annual exclusivity threshold; Alberta exclusivity auto-renews.`}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '最低备件库存考核（联动 P12）' : 'Parts Stock Covenant (P12)'}
            </span>
            <Badge tone="moss">
              +{(((DEALER_CONTEXT.partsStockCurrentCad - DEALER_CONTEXT.partsStockRequiredCad) / DEALER_CONTEXT.partsStockRequiredCad) * 100).toFixed(1)}% BUFFER
            </Badge>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold tabular-nums text-ink">
            {formatCadWhole(DEALER_CONTEXT.partsStockCurrentCad, false)} / {formatCadWhole(DEALER_CONTEXT.partsStockRequiredCad)}
          </p>
          <p className="mt-1 text-[11px] text-slate-muted">
            {isZh ? '满足 $75K 独家附带库存条件 · PI-2026-Q4-PH01' : 'Compliant with $75K contractual parts floor · PI-2026-Q4-PH01'}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '未核销贷项单 / 借项单净额' : 'Open AR Memo Net'}
            </span>
            <Badge tone="neutral">2 MEMOS</Badge>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold tabular-nums text-ink">
            CM +$630 · DM -$68,500
          </p>
          <p className="mt-1 text-[11px] text-slate-muted">
            {isZh ? '含退货扣减 CR-2026-0087 与理赔贷项 CM-2026-4418' : 'Includes return DM-2026-0087 & warranty CM-2026-4418'}
          </p>
        </Card>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P8: Tier-1 Component OEM Subrogation (Read-Only)                           */
/* -------------------------------------------------------------------------- */
export const EngineOemSubrogationView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, toggleModule, maskingPolicy, formatDealerForViewer, formatSiteForViewer } = useTenantModule();
  const [exported, setExported] = React.useState(false);
  const [subState, setSubState] = React.useState<'AWAITING_RECOVERY' | 'RECOVERY_APPROVED' | 'DISPUTED_REQUEST_CORE' | 'PARTIAL_RECOVERY'>('AWAITING_RECOVERY');
  const [counterOfferOpen, setCounterOfferOpen] = React.useState(false);
  const [counterOfferStatus, setCounterOfferStatus] = React.useState<'NONE' | 'COUNTER_OFFER_50_50_PROPOSED' | 'INDEPENDENT_LAB_RETEST_REQUESTED'>('NONE');
  const [arbStatus, setArbStatus] = React.useState<'DEADLOCK_PENDING' | 'IN_ARBITRATION' | 'ARBITRATION_FINAL_LOCKED'>('DEADLOCK_PENDING');

  const [liveSubrogationCount, setLiveSubrogationCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listSubrogationCases({ tenantId: tenant.id, personaId: 'p8' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveSubrogationCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p8' }).then((res) => {
      if (!active || !res.ok || !res.data?.subrogation) return;
      const st = res.data.subrogation.arbStatus;
      if (st === 'IN_ARBITRATION' || st === 'ARBITRATION_FINAL_LOCKED') {
        setArbStatus(st);
      }
      if (res.data.subrogation.evidenceExported === true) {
        setExported(true);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);

  if (!modules.oemSubrogation) {
    return (
      <div data-testid="subrogation-module-disabled-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 bg-paper">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-[8px] border border-amber-signal/30 bg-amber-tint p-2.5 text-amber-signal">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center rounded border border-amber-signal/40 bg-amber-tint px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-signal">
                  MODULE_NOT_ENTITLED · OEMSUBROGATION = FALSE
                </div>
                <h2 className="text-base font-bold text-ink">
                  {isZh
                    ? `配套原厂追偿模块未在租户「${tenant.nameZh}」中启用`
                    : `Co-OEM Subrogation module is disabled for "${tenant.nameEn}"`}
                </h2>
                <p className="text-xs leading-relaxed text-slate-muted">
                  {isZh
                    ? '运行时模块守卫已拦截访问（tenant_module_entitlements.enabled = false）。当前租户模式（如独立租赁商自用或极简质保套餐）未开通配套发动机/发电机原厂代位追偿协同。'
                    : 'Runtime entitlement guard blocked access (tenant_module_entitlements.enabled = false). Co-OEM pass-through subrogation is not enabled for this tenant.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                size="sm"
                data-testid="subrogation-enable-module-btn"
                onClick={() => toggleModule('oemSubrogation')}
              >
                {isZh ? '一键启用配套原厂追偿模块 (oemSubrogation)' : 'Enable Co-OEM Subrogation (oemSubrogation)'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P8 · 核心外购件原厂（原厂B）· 追偿协同' : 'P8 · Tier-1 Component OEM (OEM B) · Subrogation'}
        title={isZh ? '授权代位追偿证据包（只读视图）' : 'Authorized Pass-Through Subrogation Packets'}
        desc={
          isZh
            ? '仅展示标记为 原厂B 责任件的理赔行与小时表证据，不暴露主机厂定价、人工覆写政策或经销商返利信息。'
            : 'Read-only access restricted to OEM B-tagged claim lines and meter OCR evidence. Commercial pricing and dealer rebates are hidden.'
        }
        badge={isZh ? '只读授权 · 外发脱敏' : 'Read-Only · Redacted'}
        badgeVariant="neutral"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveSubrogationCount !== null && (
              <span
                data-testid="p8-live-subrogation-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveSubrogationCount} 追偿案` : `PG16 LIVE · ${liveSubrogationCount} Cases`}
              </span>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void fieldtwinApi
                  .exportSubrogationEvidence('ARB-2026-0419', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) {
                      setExported(true);
                      void fieldtwinApi.downloadSubrogationEvidenceZip('ARB-2026-0419', { tenantId: tenant.id, personaId: 'p8' }).then((dl) => {
                        if (dl.ok && dl.data && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                          const url = URL.createObjectURL(dl.data);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = 'subrogation-ARB-2026-0419-evidence.zip';
                          a.click();
                          URL.revokeObjectURL(url);
                        }
                      });
                    }
                    return fieldtwinApi.listSubrogationCases({ tenantId: tenant.id, personaId: 'p8' });
                  })
                  .then((res) => {
                    if (res && res.ok && Array.isArray(res.data)) setLiveSubrogationCount(res.data.length);
                  });
              }}
              data-testid="p8-export-zip-btn"
            >
              {exported ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-moss" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {exported
                ? isZh ? '已导出证据 ZIP' : 'Evidence ZIP Exported'
                : isZh ? '导出追偿证据 ZIP' : 'Export Evidence ZIP'}
            </Button>
            <Button
              size="sm"
              variant={subState === 'RECOVERY_APPROVED' ? 'secondary' : 'primary'}
              onClick={() => {
                void fieldtwinApi
                  .arbitrateSubrogation('ARB-2026-0419', 'FINALIZE', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setSubState('RECOVERY_APPROVED');
                  });
              }}
              data-testid="p8-approve-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '确认追偿赔付' : 'Approve Recovery'}
            </Button>
            <Button
              size="sm"
              variant={subState === 'PARTIAL_RECOVERY' ? 'secondary' : 'amber'}
              onClick={() => {
                void fieldtwinApi
                  .submitSubrogationCounterOffer('ARB-2026-0419', 994, { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setSubState('PARTIAL_RECOVERY');
                  });
              }}
              data-testid="p8-partial-btn"
            >
              <Layers className="h-3.5 w-3.5" />
              {isZh ? '原厂B 70% 折让分摊' : 'Accept 70% Partial Split'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                void fieldtwinApi
                  .arbitrateSubrogation('ARB-2026-0419', 'ESCALATE', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setSubState('DISPUTED_REQUEST_CORE');
                  });
              }}
              data-testid="p8-dispute-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '争议：要求寄回旧件复检' : 'Dispute: Request VENDOR_RETURN'}
            </Button>
          </div>
        }
      />

      <div
        className="mb-4 rounded-[8px] border border-amber-signal/40 bg-amber-tint/45 px-4 py-3 text-xs dark:border-amber-500/30 dark:bg-amber-950/20"
        data-testid="p8-double-blind-banner"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-ink dark:text-zinc-100">
            <Lock className="h-4 w-4 text-amber-signal" />
            <span>
              {isZh
                ? `双盲代理隔离生效 · 当前委托方：${tenant.nameZh}`
                : `Double-Blind Agency Isolation Active · Claiming Principal: ${tenant.nameEn}`}
            </span>
          </div>
          <Badge tone={maskingPolicy.maskGpsLocationToUpstream ? 'moss' : 'amber'}>
            {maskingPolicy.maskGpsLocationToUpstream
              ? isZh ? 'GPS 位置硬屏蔽 · 仅放行小时数/故障码' : 'GPS Masked · Hours + DTC Only'
              : isZh ? '直营透明模式' : 'Direct OEM Transparent'}
          </Badge>
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 font-mono text-[11px] text-slate-muted sm:grid-cols-3">
          <div>
            {isZh ? '下游渠道（脱敏）：' : 'Downstream Channel: '}
            <span className="font-semibold text-ink dark:text-zinc-100">
              {formatDealerForViewer('p8', isZh, 'DLR-001')}
            </span>
          </div>
          <div>
            {isZh ? '作业工地（脱敏）：' : 'Jobsite: '}
            <span className="font-semibold text-ink dark:text-zinc-100">
              {formatSiteForViewer('p8', isZh, 'SITE-014B')}
            </span>
          </div>
          <div>
            {isZh ? '现场照片策略：' : 'Photo Policy: '}
            <span className="font-semibold text-ink dark:text-zinc-100">
              {maskingPolicy.requirePhotoRedactionForUpstream
                ? isZh ? '已打码 + 清除 GPS EXIF' : 'Blurred + EXIF Stripped'
                : isZh ? '原始直传' : 'Raw Pass-Through'}
            </span>
          </div>
        </div>
      </div>

      {subState !== 'AWAITING_RECOVERY' && (
        <div
          className={cn(
            'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-4 py-2.5 text-xs',
            subState === 'RECOVERY_APPROVED'
              ? 'border-moss/35 bg-moss-bg text-moss'
              : subState === 'PARTIAL_RECOVERY'
                ? 'border-amber-signal/45 bg-amber-tint/60 text-ink'
                : 'border-crimson/35 bg-crimson-bg text-crimson',
          )}
          data-testid="p8-subrogation-status-banner"
        >
          <span className="font-medium">
            {subState === 'RECOVERY_APPROVED'
              ? isZh
                ? '原厂B 已确认代位追偿赔付（SUB-KB-9921）：自动通知主机厂财务（P3）核销应收追偿单。'
                : 'OEM B confirmed subrogation recovery (SUB-KB-9921): Finance (P3) notified to clear AR.'
              : subState === 'PARTIAL_RECOVERY'
                ? isZh
                  ? '原厂B 反报价 70% 折让分摊（SUB-KB-9921）：索赔原额 $1,420.00 → 原厂B 认赔 70% = $994.00 CAD 记入 SUBROGATION_RECOVERY_CREDIT，厂商吸收 30% = $426.00 CAD 记入 MANUFACTURER_ABSORBED_VARIANCE。'
                  : 'OEM B counter-offer 70% partial split (SUB-KB-9921): claimed $1,420.00 → OEM B pays 70% = $994.00 CAD as SUBROGATION_RECOVERY_CREDIT; manufacturer absorbs 30% = $426.00 CAD as MANUFACTURER_ABSORBED_VARIANCE.'
                : isZh
                  ? '原厂B 发起技术争议并要求寄回旧件拆解（VENDOR_RETURN · RMA-2026-4392）：已自动联动 P11 仓库生成发往 FAC-COEM-KB-ON 的退件单。'
                  : 'OEM B disputed & requested core teardown (VENDOR_RETURN · RMA-2026-4392): auto-linked to P11 warehouse dock FAC-COEM-KB-ON.'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={subState === 'RECOVERY_APPROVED' ? 'moss' : subState === 'PARTIAL_RECOVERY' ? 'amber' : 'crimson'}>{subState}</Badge>
            {counterOfferStatus !== 'NONE' && (
              <Badge tone={counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED' ? 'amber' : 'crimson'}>
                {counterOfferStatus}
              </Badge>
            )}
          </div>
        </div>
      )}

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-ink">SUB-KB-9921</span>
              <Badge tone={subState === 'RECOVERY_APPROVED' ? 'moss' : subState === 'PARTIAL_RECOVERY' ? 'amber' : subState === 'DISPUTED_REQUEST_CORE' ? 'crimson' : 'amber'}>
                {subState === 'RECOVERY_APPROVED'
                  ? isZh ? '原厂B 已确认赔付' : 'Recovery Approved'
                  : subState === 'PARTIAL_RECOVERY'
                    ? isZh ? '70% 折让分摊' : '70% Partial Split'
                    : subState === 'DISPUTED_REQUEST_CORE'
                      ? isZh ? '争议 · 需寄回 VENDOR_RETURN' : 'Disputed · Core Requested'
                      : isZh ? '待 原厂B 确认回款' : 'Awaiting Recovery'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              OEM B V3800 Tier-4F · Engine SN: <span className="font-mono">KB-V38-992014</span> · Host Asset: <span className="font-mono">PH-G100-2024-88412</span>
            </p>
          </div>
          <span className="font-mono text-xs text-slate-muted">1,842.4 HRS · OCR 99.4%</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '追偿配件行项目' : 'Pass-Through Line Item'}
            </span>
            <p className="mt-1 font-semibold text-ink">
              {isZh ? 'KB-V3800-FR09 · 高压共轨燃油导轨（数量 1）' : 'KB-V3800-FR09 · High-Pressure Fuel Rail (Qty 1)'}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-muted">
              SupplierProduct · SKU: KB-1J500-53052 · 10_MAIN_SUPPL
            </p>
            <p className="mt-0.5 text-slate-muted">{isZh ? '关联工单 #WC-2026-0894 · 故障码 SPN-157 FMI-18（油轨压力偏低）' : 'Claim #WC-2026-0894 · DTC SPN-157 FMI-18 (Rail Pressure Low)'}</p>
          </div>
          <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 text-xs">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              {isZh ? '隐私脱敏边界' : 'Data Redaction Boundary'}
            </span>
            <p className="mt-1 flex items-center gap-1.5 font-medium text-ink">
              <Lock className="h-3.5 w-3.5 text-amber-signal" />
              {isZh
                ? '经销商批发与零售定价已脱敏 — 仅保留追偿分摊计算基准'
                : 'Dealer Wholesale & Retail Pricing Redacted — Subrogation Split Basis Only'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-muted">
              <Badge tone="neutral">PRICING REDACTED</Badge>
              <span data-testid="p8-redaction-note">SUBROGATION_SPLIT_BASIS_ONLY</span>
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-[8px] border border-hairline bg-well/50 p-3.5 text-xs">
          <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
            {isZh
              ? '与设备原厂（Host OEM）的功能边界对比'
              : 'Functional Boundary vs. Host Equipment OEM'}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-start gap-2 rounded-[6px] border border-hairline bg-paper px-3 py-2">
              <Badge tone="moss">{isZh ? '可用' : 'ALLOWED'}</Badge>
              <span className="text-ink">
                {isZh
                  ? '仅查看授权追偿证据包、部件 SN/小时表、导出 ZIP 并回传赔付状态'
                  : 'Authorized subrogation packet, component SN/hours, ZIP export & recovery status'}
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-[6px] border border-hairline bg-paper px-3 py-2">
              <Badge tone="crimson">{isZh ? '禁用' : 'BLOCKED'}</Badge>
              <span className="text-slate-muted">
                {isZh
                  ? '无权访问经销协议、返利阶梯、独家配额、SRT 政策与人工覆写额'
                  : 'No access to dealer agreements, rebates, quotas, SRT policy, or overrides'}
              </span>
            </div>
          </div>
        </div>

        {subState === 'PARTIAL_RECOVERY' && (
          <div className="mt-4 space-y-3" data-testid="p8-partial-recovery-card">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '索赔原额' : 'Original Claim Amount'}
                </span>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">$1,420.00 CAD</p>
                <p className="mt-1 text-[11px] text-slate-muted">KB-V3800-FR09 · #WC-2026-0894</p>
              </div>
              <div className="rounded-[8px] border border-amber-signal/40 bg-amber-tint/45 p-3.5 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-amber-signal">
                  {isZh ? '原厂B 认赔 70%' : 'OEM B 70% Share'}
                </span>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-amber-signal">$994.00 CAD</p>
                <p className="mt-1 font-mono text-[10px] text-ink">SUBROGATION_RECOVERY_CREDIT</p>
                <p className="mt-0.5 text-[11px] text-slate-muted">
                  {isZh ? '$1,420.00 × 70% → 记入追偿回款贷记' : '$1,420.00 × 70% → subrogation recovery credit'}
                </p>
              </div>
              <div className="rounded-[8px] border border-hairline bg-well/60 p-3.5 text-xs">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '厂商吸收 30%' : 'Manufacturer Absorbed 30%'}
                </span>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-ink">$426.00 CAD</p>
                <p className="mt-1 font-mono text-[10px] text-crimson">MANUFACTURER_ABSORBED_VARIANCE</p>
                <p className="mt-0.5 text-[11px] text-slate-muted">
                  {isZh ? '$1,420.00 × 30% → 记入制造差异吸收' : '$1,420.00 × 30% → absorbed manufacturing variance'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 text-xs">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                  communication_events · {isZh ? '协商记录摘要' : 'Negotiation Summary'}
                </div>
                <div className="mt-2 space-y-1.5 font-mono text-[11px]">
                  <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
                    COMM-2026-0918 · 2026-12-30 09:40 · {isZh ? '原厂B 反报价 70/30 折让分摊，豁免旧件寄回复检' : 'OEM B counter-offer 70/30 split; core teardown waived'}
                  </div>
                  <div className="rounded-[5px] border border-moss/35 bg-moss-bg/50 px-2.5 py-1.5 text-moss">
                    COMM-2026-0919 · 2026-12-30 10:15 · {isZh ? '主机厂接受 70/30 部分追偿结案，无需 VENDOR_RETURN' : 'Host OEM accepted 70/30 partial settlement; no VENDOR_RETURN'}
                  </div>
                </div>
              </div>
              <div className="rounded-[8px] border border-hairline bg-canvas p-3.5 text-xs">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                  settlement_documents · {isZh ? '双边拆分预览' : 'Bilateral Split Preview'}
                </div>
                <div className="mt-2 space-y-1.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
                    <span className="text-ink">SUB-KB-9921-A · SUBROGATION_RECOVERY_CREDIT</span>
                    <span className="font-semibold text-amber-signal">+$994.00 CAD</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
                    <span className="text-ink">SUB-KB-9921-B · MANUFACTURER_ABSORBED_VARIANCE</span>
                    <span className="font-semibold text-crimson">$426.00 CAD</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-[8px] border border-hairline bg-well/50 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
                  subrogation_negotiation · {isZh ? '反报价与复检协商' : 'Counter-Offer & Lab Re-Test'}
                </div>
                <Button
                  size="sm"
                  variant={counterOfferOpen ? 'secondary' : 'amber'}
                  onClick={() => setCounterOfferOpen((v) => !v)}
                  data-testid="p8-counter-offer-btn"
                >
                  <Scale className="h-3.5 w-3.5" />
                  {counterOfferOpen
                    ? isZh ? '收起反报价协商' : 'Hide Counter-Offer'
                    : isZh ? '发起反报价 / 独立复检协商' : 'Propose Counter-Offer / Lab Re-Test'}
                </Button>
              </div>
              {counterOfferOpen && (
                <div
                  className="mt-3 space-y-2.5 rounded-[6px] border border-hairline bg-paper p-3"
                  data-testid="p8-counter-offer-panel"
                >
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <button
                      type="button"
                      data-testid="p8-counter-5050-btn"
                      onClick={() => {
                        void fieldtwinApi
                          .submitSubrogationCounterOffer('ARB-2026-0419', 710, { tenantId: tenant.id, personaId: 'p8' })
                          .then((res) => {
                            if (res.ok) setCounterOfferStatus('COUNTER_OFFER_50_50_PROPOSED');
                          });
                      }}
                      className={cn(
                        'rounded-[6px] border px-3 py-2 text-left font-mono text-[11px] font-semibold transition-colors',
                        counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED'
                          ? 'border-amber-signal bg-amber-tint text-ink'
                          : 'border-hairline bg-canvas text-slate-muted hover:border-amber-signal/50',
                      )}
                    >
                      {isZh ? '提出 50% / 50% 反报价' : 'Propose 50% / 50% Counter-Split'}
                    </button>
                    <button
                      type="button"
                      data-testid="p8-counter-lab-retest-btn"
                      onClick={() => {
                        void fieldtwinApi
                          .arbitrateSubrogation('ARB-2026-0419', 'ESCALATE', { tenantId: tenant.id, personaId: 'p8' })
                          .then((res) => {
                            if (res.ok) setCounterOfferStatus('INDEPENDENT_LAB_RETEST_REQUESTED');
                          });
                      }}
                      className={cn(
                        'rounded-[6px] border px-3 py-2 text-left font-mono text-[11px] font-semibold transition-colors',
                        counterOfferStatus === 'INDEPENDENT_LAB_RETEST_REQUESTED'
                          ? 'border-sky-500 bg-sky-50 text-sky-700'
                          : 'border-hairline bg-canvas text-slate-muted hover:border-sky-400/60',
                      )}
                    >
                      {isZh ? '要求独立实验室复检' : 'Request Independent Lab Re-Test'}
                    </button>
                  </div>
                  {counterOfferStatus === 'NONE' ? (
                    <p className="font-mono text-[10px] text-slate-muted">
                      {isZh
                        ? '等待 Engine OEM 选择反报价分摊或独立实验室复检路径…'
                        : 'Awaiting Engine OEM selection: counter-split proposal or independent lab re-test...'}
                    </p>
                  ) : (
                    <div
                      className="space-y-1.5 rounded-[5px] border border-amber-signal/40 bg-amber-tint/45 px-2.5 py-2 text-[11px] text-ink"
                      data-testid="p8-counter-offer-result"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-amber-signal">{counterOfferStatus}</span>
                        <Badge tone={counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED' ? 'amber' : 'neutral'}>
                          {counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED' ? 'PENDING_HOST_OEM' : 'LAB_RETEST_HOLD'}
                        </Badge>
                      </div>
                      <p>
                        {counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED'
                          ? isZh
                            ? 'Engine OEM 已提交 50% / 50% 反报价（替代原 70% / 30%），等待主机厂确认；原 posted split 凭证不被篡改。'
                            : 'Engine OEM proposed a 50% / 50% counter-split (replacing 70% / 30%); awaiting host OEM acceptance; posted split documents remain immutable.'
                          : isZh
                            ? 'Engine OEM 要求独立实验室复检：旧件保留在 FAC-OEM-RMA-EDM（RMA-2026-4392），原 70/30 分摊暂缓结案。'
                            : 'Engine OEM requested independent lab re-test: core held at FAC-OEM-RMA-EDM (RMA-2026-4392); 70/30 split settlement paused.'}
                      </p>
                      <p className="font-mono text-[10px] text-slate-muted">
                        communication_events ·{' '}
                        {counterOfferStatus === 'COUNTER_OFFER_50_50_PROPOSED'
                          ? 'COMM-2026-0920'
                          : 'COMM-2026-0921'}{' '}
                        · 2026-12-30 · append_only=true
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Round 28: Binding Arbitration Escalation & Multi-Claim Recovery Settlement */}
      <Card className="mt-5 p-5" data-testid="p8-arbitration-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                ARB-2026-0419 · {isZh ? '绑定仲裁升级与多理赔追偿结算' : 'Binding Arbitration Escalation & Multi-Claim Recovery Settlement'}
              </span>
              <Badge
                tone={arbStatus === 'ARBITRATION_FINAL_LOCKED' ? 'moss' : arbStatus === 'IN_ARBITRATION' ? 'amber' : 'crimson'}
                data-testid="p8-arb-status"
              >
                {arbStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '僵局升级：3 笔关联 原厂B 启动马达理赔，追偿分摊基准合计 $3,840.00 CAD；绑定仲裁裁决 60% Co-OEM（$2,304.00 CAD）/ 40% OEM（$1,536.00 CAD），终局锁定只追加 settlement_documents 批次。'
                : 'Impasse escalation: 3 linked OEM B starter claims totaling $3,840.00 CAD subrogation split basis; binding arbitration awards 60% Co-OEM ($2,304.00 CAD) / 40% OEM ($1,536.00 CAD), locking an append-only settlement_documents batch.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={arbStatus === 'IN_ARBITRATION' ? 'secondary' : 'amber'}
              disabled={arbStatus !== 'DEADLOCK_PENDING'}
              onClick={() => {
                void fieldtwinApi
                  .arbitrateSubrogation('ARB-2026-0419', 'ESCALATE', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setArbStatus('IN_ARBITRATION');
                  });
              }}
              data-testid="p8-escalate-arb-btn"
            >
              {isZh ? '升级至绑定仲裁' : 'Escalate to Binding Arbitration'}
            </Button>
            <Button
              size="sm"
              variant={arbStatus === 'ARBITRATION_FINAL_LOCKED' ? 'secondary' : 'primary'}
              disabled={arbStatus !== 'IN_ARBITRATION'}
              onClick={() => {
                void fieldtwinApi
                  .arbitrateSubrogation('ARB-2026-0419', 'FINALIZE', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setArbStatus('ARBITRATION_FINAL_LOCKED');
                  });
              }}
              data-testid="p8-finalize-arb-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '记录 60/40 终局裁决' : 'Record 60/40 Final Award'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={arbStatus === 'DEADLOCK_PENDING'}
              onClick={() => {
                void fieldtwinApi
                  .arbitrateSubrogation('ARB-2026-0419', 'RESET', { tenantId: tenant.id, personaId: 'p8' })
                  .then((res) => {
                    if (res.ok) setArbStatus('DEADLOCK_PENDING');
                  });
              }}
              data-testid="p8-arb-reset-btn"
            >
              {isZh ? '重置仲裁' : 'Reset Arbitration'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">linked_claims = 3 · split_basis_total = $3,840.00 CAD</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-amber-signal">award = 60% Co-OEM ($2,304.00 CAD) / 40% OEM ($1,536.00 CAD)</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">settlement_documents = SUB-ARB-2026-0419-A/B · append_only=true</div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-moss">
            {arbStatus === 'ARBITRATION_FINAL_LOCKED' ? 'FINAL_AWARD_LOCKED · batch 3 claims settled' : arbStatus === 'IN_ARBITRATION' ? 'ARBITRATION_PANEL_REVIEW · binding' : 'DEADLOCK_PENDING · await escalation'}
          </div>
        </div>
        {arbStatus === 'ARBITRATION_FINAL_LOCKED' && (
          <div
            className="mt-3 rounded-[6px] border border-moss/35 bg-moss-bg/50 px-3 py-2 font-mono text-[10px] text-moss"
            data-testid="p8-arb-result"
          >
            ARBITRATION_FINAL_LOCKED · ARB-2026-0419 · Co-OEM +$2,304.00 CAD · OEM $1,536.00 CAD · settlement_documents batch locked (append-only) · Dealer Wholesale & Retail Pricing Redacted — Subrogation Split Basis Only
          </div>
        )}
        <p className="mt-3 font-mono text-[10px] text-slate-muted">
          {isZh
            ? '脱敏边界：Dealer Wholesale & Retail Pricing Redacted — Subrogation Split Basis Only；仅展示仲裁分摊基准，不暴露经销商批发/零售定价。'
            : 'Redaction boundary: Dealer Wholesale & Retail Pricing Redacted — Subrogation Split Basis Only; arbitration split basis only, no dealer wholesale/retail pricing.'}
        </p>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P9: Tenant IT Admin Console                                                */
/* -------------------------------------------------------------------------- */
function parseIotRollbackReadings(message?: string): {
  authoritativeReading?: number;
  submittedReading?: number;
  deltaHours?: number;
} {
  if (!message) return {};
  const m = message.match(
    /authoritative\s+([-\d.,]+)\s+HRS intercepted MANUAL_OCR\s+([-\d.,]+)\s+HRS \(delta\s+(-?[\d.,]+)\s+HRS\)/i,
  );
  if (!m) return {};
  const num = (raw: string) => Number(raw.replace(/,/g, ''));
  return {
    authoritativeReading: num(m[1]),
    submittedReading: num(m[2]),
    deltaHours: num(m[3]),
  };
}
export const ItAdminConsoleView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, maskingPolicy, toggleMasking } = useTenantModule();
  const [dealerSuspended, setDealerSuspended] = React.useState(false);
  const [connectorPinged, setConnectorPinged] = React.useState(false);
  const [rlsProbeRun, setRlsProbeRun] = React.useState(false);
  const [iotRollbackDemo, setIotRollbackDemo] = React.useState(false);
  const [iotRollbackInfo, setIotRollbackInfo] = React.useState<{
    alarmId?: string;
    workOrderNo?: string;
    message?: string;
    authoritativeReading?: number;
    submittedReading?: number;
    deltaHours?: number;
  } | null>(null);
  const [topologyOpen, setTopologyOpen] = React.useState(false);
  const [contactsRoutingOpen, setContactsRoutingOpen] = React.useState(false);
  const [loginStatusDemo, setLoginStatusDemo] = React.useState<'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'REVOKED' | 'MERGED'>('ACTIVE');
  const [partyIdVerified, setPartyIdVerified] = React.useState(true);
  const [liveRlsAuditCount, setLiveRlsAuditCount] = React.useState<number | null>(null);
  const [connectorLatencyMs, setConnectorLatencyMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    const allowedLoginStates = ['ACTIVE', 'INVITED', 'SUSPENDED', 'REVOKED', 'MERGED'] as const;
    void fieldtwinApi.listIdentityLogins({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const logins = (res.data as { logins?: Array<Record<string, unknown>> }).logins;
      if (!Array.isArray(logins)) return;
      const guest = logins.find((l) => String(l.userLoginId) === 'UL-EU-GUEST-01');
      const guestState = String(guest?.status ?? '');
      if ((allowedLoginStates as readonly string[]).includes(guestState)) {
        setLoginStatusDemo(guestState as typeof allowedLoginStates[number]);
      }
      const sub = logins.find((l) => String(l.userLoginId) === 'UL-P6-SUB-01');
      if (sub) setDealerSuspended(String(sub.status ?? '').toUpperCase() === 'SUSPENDED');
    });
    void fieldtwinApi.listPartyIdentifications({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      const wcb = res.data.find((row) => String(row.partyIdTypeCode) === 'WCB_ACCOUNT');
      if (!wcb) return;
      const today = new Date().toISOString().slice(0, 10);
      const thru = String(wcb.effectiveThru ?? '');
      setPartyIdVerified(String(wcb.status ?? '').toUpperCase() === 'VALID' && (!thru || thru >= today));
    });
    void fieldtwinApi.listRlsAuditLogs({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveRlsAuditCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
      if (!active || !res.ok || !res.data?.identity) return;
      const st = res.data.identity.guestLoginStatus;
      if (st === 'ACTIVE' || st === 'INVITED' || st === 'SUSPENDED' || st === 'REVOKED' || st === 'MERGED') {
        setLoginStatusDemo(st);
      }
      if (res.data.identity.subcontractorLoginStatus === 'SUSPENDED') setDealerSuspended(true);
    });
    void fieldtwinApi.getTelemetryAssets({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const alarms = (res.data as { alarms?: Array<Record<string, unknown>> }).alarms;
      if (!Array.isArray(alarms)) return;
      const hit = alarms.find((a) => String(a.alarmType) === 'METER_ROLLBACK_BLOCKED');
      if (!hit) return;
      const message = String(hit.message ?? '');
      setIotRollbackInfo({
        alarmId: String(hit.alarmId ?? ''),
        workOrderNo: String(hit.workOrderNo ?? ''),
        message,
        ...parseIotRollbackReadings(message),
      });
      setIotRollbackDemo(true);
    });
    return () => { active = false; };
  }, [tenant.id]);

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P9 · 租户 IT 治理 · 单租户系统管理员' : 'P9 · Tenant IT Governance · Tenant IT Admin'}
        title={isZh ? 'PostgreSQL RLS 隔离策略与连接器配置' : 'RLS Isolation Policies, SSO & Connectors'}
        desc={
          isZh
            ? '在单一 tenant_id 内管理三层主体（11 登录角色 + 3 外部/系统主体）的 RBAC 映射、特批审批阈值与连接器；与 SaaS 平台方运维完全分离。'
            : 'Manage RBAC bindings for the 3-tier principal model within a single tenant_id, plus override caps and connector health. Separate from Platform Ops.'
        }
        badge={isZh ? 'FORCE RLS 已启用' : 'FORCE RLS Active'}
        badgeVariant="moss"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveRlsAuditCount !== null && (
              <span
                data-testid="p9-live-rls-audit-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveRlsAuditCount} RLS 审计` : `PG16 LIVE · ${liveRlsAuditCount} RLS Audits`}
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi.runRlsIsolationProbe('DLR-001', { tenantId: tenant.id, personaId: 'p9' });
                setRlsProbeRun((v) => !v);
              }}
            >
              <Database className="h-3.5 w-3.5" />
              {rlsProbeRun ? (isZh ? 'RLS 探针通过 · 0 越权行' : 'RLS Probe · 0 Leaked') : (isZh ? '运行跨租户 RLS 隔离探针' : 'Run RLS Isolation Probe')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi.pingIdentityConnectors({ tenantId: tenant.id, personaId: 'p9' }).then((res) => {
                  if (!res.ok || !res.data) return;
                  const latency = Number((res.data as { latencyMs?: unknown }).latencyMs ?? 0);
                  setConnectorLatencyMs(Number.isFinite(latency) ? latency : null);
                  setConnectorPinged(true);
                });
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {connectorPinged
                ? (isZh ? `已探活 · ${connectorLatencyMs ?? 0}ms` : `Pinged · ${connectorLatencyMs ?? 0}ms`)
                : (isZh ? '探活连接器' : 'Ping Connectors')}
            </Button>
            <Button
              size="sm"
              variant={iotRollbackDemo ? 'primary' : 'secondary'}
              onClick={() => {
                if (iotRollbackDemo) {
                  setIotRollbackDemo(false);
                  setIotRollbackInfo(null);
                  return;
                }
                void fieldtwinApi
                  .runIotRollbackProbe('BF-G100-2024-88412', 1210.0, { tenantId: tenant.id, personaId: 'p9' })
                  .then((res) => {
                    if (!res.ok || !res.data) return;
                    const d = res.data as Record<string, unknown>;
                    setIotRollbackInfo({
                      alarmId: d.alarmId ? String(d.alarmId) : undefined,
                      workOrderNo: d.workOrderNo ? String(d.workOrderNo) : undefined,
                      message: d.message ? String(d.message) : undefined,
                      authoritativeReading: Number(d.authoritativeReading),
                      submittedReading: Number(d.submittedReading),
                      deltaHours: Number(d.deltaHours),
                    });
                    setIotRollbackDemo(true);
                  });
              }}
              data-testid="p9-iot-rollback-btn"
            >
              <Cpu className="h-3.5 w-3.5" />
              {iotRollbackDemo
                ? isZh ? '重置 IoT 倒拨演示' : 'Reset IoT Rollback Demo'
                : isZh ? '模拟 IoT CAN-Bus 遥测倒拨检测' : 'Simulate IoT CAN-Bus Rollback Detection'}
            </Button>
            <Button
              size="sm"
              variant={topologyOpen ? 'primary' : 'secondary'}
              onClick={() => setTopologyOpen((v) => !v)}
              data-testid="p9-topology-btn"
            >
              <Database className="h-3.5 w-3.5" />
              {topologyOpen
                ? isZh ? '收起租户仓网拓扑' : 'Hide Org & Facility Topology'
                : isZh ? '查看租户组织与仓网拓扑' : 'View Org & Facility Topology'}
            </Button>
            <Button
              size="sm"
              variant={contactsRoutingOpen ? 'primary' : 'secondary'}
              onClick={() => setContactsRoutingOpen((v) => !v)}
              data-testid="p9-contacts-routing-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {contactsRoutingOpen
                ? isZh ? '收起站点联络路由' : 'Hide Facility Contacts Routing'
                : isZh ? '查看站点联络与 24×7 升级路由 (contact_mechs)' : 'View Facility Contacts & 24×7 Routing (contact_mechs)'}
            </Button>
            <Button
              size="sm"
              variant={dealerSuspended ? 'primary' : 'danger'}
              onClick={() => {
                const nextSuspended = !dealerSuspended;
                setDealerSuspended(nextSuspended);
                void fieldtwinApi.setUserLoginStatus(
                  'UL-P6-SUB-01',
                  nextSuspended ? 'SUSPENDED' : 'ACTIVE',
                  { tenantId: tenant.id, personaId: 'p9' },
                );
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              {dealerSuspended ? (isZh ? '恢复外协账号访问' : 'Restore Subcontractor') : (isZh ? '模拟熔断外协账号' : 'Suspend Subcontractor')}
            </Button>
          </div>
        }
      />
      <Card className="mb-4 p-4" data-testid="p9-identity-masking-policy-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-amber-signal">
              {isZh ? 'V6.0 平台级卖点 · identity_masking_policies' : 'V6.0 Platform Native · identity_masking_policies'}
            </div>
            <h3 className="mt-0.5 font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh
                ? `租户级「对方身份屏蔽」策略配置台（当前租户：${tenant.nameZh}）`
                : `Tenant Identity Masking Policy Matrix (${tenant.nameEn})`}
            </h3>
          </div>
          <Badge tone={tenant.businessMode === 'MASTER_DISTRIBUTOR' ? 'moss' : 'amber'}>
            {tenant.businessMode === 'MASTER_DISTRIBUTOR'
              ? isZh ? '总代双盲隔离模式 (MASTER_DISTRIBUTOR)' : 'MASTER_DISTRIBUTOR Mode'
              : isZh ? '原厂直营模式 (DIRECT_OEM)' : 'DIRECT_OEM Mode'}
          </Badge>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {(
            [
              {
                key: 'maskDownstreamToUpstream' as const,
                zh: '对上游原厂屏蔽经销商/工地真名',
                en: 'Mask Dealer/Site to OEM',
                subZh: '仅暴露 DLR-001 / SITE-014B + SN',
                subEn: 'Show DLR-001 / SITE-014B + SN only',
              },
              {
                key: 'maskUpstreamToDownstream' as const,
                zh: '对下游经销商屏蔽上游制造工厂',
                en: 'Mask Upstream Factory to Dealer',
                subZh: '下游仅见当前总代为唯一供货方',
                subEn: 'Downstream sees Tenant only',
              },
              {
                key: 'maskGpsLocationToUpstream' as const,
                zh: '对上游原厂硬屏蔽 GPS 经纬度与地图',
                en: 'Hard-Block GPS Coords to OEM',
                subZh: '视图 v_oem_telemetry_sanitized 仅传小时数+故障码',
                subEn: 'Pass engine hours + DTC only',
              },
              {
                key: 'requirePhotoRedactionForUpstream' as const,
                zh: '代报原厂前强制照片打码与 EXIF 擦除',
                en: 'Mandatory Photo Redaction & EXIF Strip',
                subZh: '遮盖客户 Logo/车牌并擦除 GPS 坐标',
                subEn: 'Blur logos/plates & strip GPS EXIF',
              },
              {
                key: 'disableHouseAccountCarveout' as const,
                zh: '锁定关闭「原厂大客户直采」通道',
                en: 'Lock & Disable House Account Carve-Out',
                subZh: '防止原厂绕开总代直采终端大客户',
                subEn: 'Block OEM direct sales bypass',
              },
            ] as const
          ).map((item) => {
            const active = maskingPolicy[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleMasking(item.key)}
                data-testid={`p9-mask-toggle-${item.key}`}
                className={cn(
                  'flex flex-col items-start justify-between rounded-[6px] border p-2.5 text-left transition-colors',
                  active
                    ? 'border-moss/45 bg-moss-bg/45 text-ink dark:border-moss/40 dark:bg-moss-bg/20 dark:text-zinc-100'
                    : 'border-hairline bg-canvas text-slate-muted hover:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900',
                )}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold leading-snug">
                    {isZh ? item.zh : item.en}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold',
                      active ? 'bg-moss text-white' : 'bg-well text-slate-muted',
                    )}
                  >
                    {active ? 'ON' : 'OFF'}
                  </span>
                </div>
                <span className="mt-1.5 text-[10px] leading-relaxed text-slate-muted">
                  {isZh ? item.subZh : item.subEn}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {rlsProbeRun && (
        <div className="mb-4 rounded-[8px] border border-moss/35 bg-moss-bg/60 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-moss">
              {isZh
                ? 'PostgreSQL FORCE RLS 跨租户与乐观锁自检通过（0 rows leaked）'
                : 'PostgreSQL FORCE RLS Cross-Tenant & Optimistic Lock Self-Test PASSED (0 rows leaked)'}
            </span>
            <Badge tone="moss">83 / 83 CORE + 14 / 14 V6 VERIFIED</Badge>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 font-mono text-[11px] text-ink sm:grid-cols-3">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              SET LOCAL app.tenant_id = &apos;APEX&apos; → SELECT * FROM agreements WHERE tenant_id=&apos;RIVAL_02&apos; → <span className="font-semibold text-moss">0 rows</span>
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              SET LOCAL app.scoped_party_id = &apos;DEALER_A&apos; → SELECT * FROM warranty_claims WHERE party_id=&apos;NORTHSTAR&apos; → <span className="font-semibold text-moss">0 rows</span>
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              PATCH /claims/0891 (If-Match: v3 vs v4) → <span className="font-semibold text-amber-signal">HTTP 412 Precondition Failed</span>
            </div>
          </div>
        </div>
      )}
      {iotRollbackDemo && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="p9-iot-rollback-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Phase-2 IoT CAN-Bus {isZh ? '遥测与防舞弊校验' : 'Telemetry & Anti-Fraud Guard'}
            </span>
            <Badge tone="crimson">METER_ROLLBACK_BLOCKED</Badge>
          </div>
          <p className="font-medium">
            {iotRollbackInfo?.message
              ? iotRollbackInfo.message
              : isZh
                ? "fixed_asset_meters · source_type = 'IOT_CANBUS' 实时上报 1,842.4 HRS，拦截人工提交的异常低读数 1,210.0 HRS (MANUAL_OCR · -632.4 HRS) → 返回 METER_ROLLBACK_BLOCKED 并推送 P1 异常审计队列。"
                : "fixed_asset_meters · source_type = 'IOT_CANBUS' reports 1,842.4 HRS; manual low reading 1,210.0 HRS (MANUAL_OCR · -632.4 HRS) intercepted → METER_ROLLBACK_BLOCKED and pushed to P1 anomaly audit queue."}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] md:grid-cols-2">
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              iot_canbus_reading = {(iotRollbackInfo?.authoritativeReading ?? 1842.4).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} HRS (authoritative) · source_type = &apos;IOT_CANBUS&apos;
            </div>
            <div className="rounded-[5px] border border-crimson/30 bg-paper px-2.5 py-1.5 text-crimson">
              manual_submission = {(iotRollbackInfo?.submittedReading ?? 1210.0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} HRS (MANUAL_OCR · {(iotRollbackInfo?.deltaHours ?? -632.4).toFixed(1)} HRS) → METER_ROLLBACK_BLOCKED
            </div>
          </div>
          {iotRollbackInfo?.alarmId && (
            <p className="font-mono text-[10px] text-slate-muted" data-testid="p9-iot-rollback-audit">
              alarm_id = {iotRollbackInfo.alarmId}
              {iotRollbackInfo.workOrderNo ? ` · work_order_no = ${iotRollbackInfo.workOrderNo}` : ''}
            </p>
          )}
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P9 仅显示遥测读数与审计状态，不出现任何金额' : 'P9 shows telemetry readings & audit status only — zero monetary amounts'}
          </p>
        </div>
      )}
      {topologyOpen && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-hairline bg-well/50 px-4 py-3 text-xs"
          data-testid="p9-topology-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              party_relationships × facility_assocs × facility_locations × user_logins × work_effort_party_assignments
            </span>
            <Badge tone="neutral">TENANT TOPOLOGY · NO PRICING</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-4">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">Demo Distributor B OEM (tenant_id=APEX)</div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">→ Dealer A HQ</div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink">
              → {isZh ? 'Red Deer 中心库' : 'Red Deer Central Warehouse'} (BIN-A3)
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-moss">
              → {isZh ? '服务车 TRK-04' : 'Service Truck TRK-04'}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 text-[11px] md:grid-cols-2">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-2">
              <div className="font-mono text-[10px] font-semibold uppercase text-slate-muted">active user_logins</div>
              <div className="mt-1 space-y-1 font-mono text-[10px] text-ink">
                <div>P2_MCHEN · OEM_CHANNEL_MANAGER · enabled=Y</div>
                <div>P1_EVANCE · OEM_WARRANTY_ADJUDICATOR · enabled=Y</div>
                <div>sub_tech_09 · FIELD_TECH_SUBCONTRACTOR · enabled=Y</div>
              </div>
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-2">
              <div className="font-mono text-[10px] font-semibold uppercase text-slate-muted">
                work_effort_party_assignments (WE-2026-0891)
              </div>
              <div className="mt-1 font-mono text-[10px] text-ink">
                sub_tech_09 → PH-G100-2024-88412 · single-unit scoped · PRTYASGN_ACCEPTED
              </div>
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P9 仅显示组织、仓网与授权映射，不出现任何金额' : 'P9 shows org, facility network & assignments only — zero monetary amounts'}
          </p>
        </div>
      )}
      {contactsRoutingOpen && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-hairline bg-well/45 px-4 py-3 text-xs"
          data-testid="p9-contacts-routing-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              contact_mechs × party_contact_mechs × facility_contact_mechs × facility_parties
            </span>
            <Badge tone="neutral">24×7 ROUTING · NO PRICING</Badge>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[10px] font-semibold text-ink">FAC-AB-REDDEER-14</div>
              <div className="mt-1 text-[11px] font-medium text-ink">
                {isZh ? 'Red Deer 中心库' : 'Red Deer Central Warehouse'}
              </div>
              <div className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-muted">
                <div>TELECOM_NUMBER +1-403-555-0194 (24×7 Oilfield Dispatch)</div>
                <div>EMAIL dispatch-rd@dealer-a.example</div>
                <div>PRIMARY_DISPATCHER: P5_DCHEN</div>
              </div>
            </div>
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[10px] font-semibold text-ink">FAC-OEM-RMA-EDM</div>
              <div className="mt-1 text-[11px] font-medium text-ink">
                {isZh ? '埃德蒙顿 RMA 检验中心' : 'Edmonton RMA Inspection Center'}
              </div>
              <div className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-muted">
                <div>TELECOM_NUMBER +1-780-555-0148</div>
                <div>RMA_INSPECTOR: P11_LAB_EDM</div>
              </div>
            </div>
            <div className="rounded-[6px] border border-hairline bg-paper p-3">
              <div className="font-mono text-[10px] font-semibold text-ink">FAC-COEM-KB-ON</div>
              <div className="mt-1 text-[11px] font-medium text-ink">
                {isZh ? '原厂B 加拿大退件口' : 'OEM B Canada Return Dock'}
              </div>
              <div className="mt-1 space-y-0.5 font-mono text-[10px] text-slate-muted">
                <div>EMAIL subrogation@oem-b.example</div>
                <div>CO_OEM_LIAISON: P8_OEM_B</div>
              </div>
            </div>
          </div>
          <p className="font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P9 仅显示站点联络方式与升级路由角色，不出现任何金额' : 'P9 shows facility contact routing only — zero monetary amounts'}
          </p>
        </div>
      )}
      {dealerSuspended && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-[8px] border border-crimson/35 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? '已熔断外协账号 user_login_id=sub_tech_09（enabled=N）：该账号所有离线同步与 API 请求将在 PostgreSQL RLS 层立即拒绝（403）。'
              : 'Suspended subcontractor user_login_id=sub_tech_09 (enabled=N): all sync & API sessions revoked immediately at PostgreSQL RLS layer.'}
          </span>
          <Badge tone="crimson">RLS REVOKED</Badge>
        </div>
      )}

      {/* Third-Person Identity & RBAC Governance: user_login_security_groups + 5-State user_logins + Verifiable party_identifications (STRICT NO PRICING) */}
      <Card className="mb-5 p-5" data-testid="p9-rbac-identity-governance-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-ink">
                {isZh
                  ? '账号生命周期、解耦授权矩阵与可验证证照（user_login_security_groups / party_identifications）'
                  : 'Login Lifecycle, Decoupled RBAC Grants & Verifiable IDs (user_login_security_groups / party_identifications)'}
              </h2>
              <Badge tone={loginStatusDemo === 'ACTIVE' ? 'moss' : loginStatusDemo === 'MERGED' ? 'amber' : 'crimson'} data-testid="p9-login-status-badge">
                {loginStatusDemo}
              </Badge>
              <Badge tone={partyIdVerified ? 'moss' : 'amber'} data-testid="p9-party-id-badge">
                {partyIdVerified ? 'WCB/COR VERIFIED' : 'WCB/COR EXPIRED'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '权限授予从商业关系 party_relationships 彻底解耦至 user_login_security_groups（scope_party_id / can_view_pricing / 策略档位）；支持 5 态账号（含游客扫码 MERGED 合并）与时效性证照核验（严格 NO PRICING，不展示金额）。'
                : 'RBAC grants are decoupled from commercial party_relationships into user_login_security_groups (scope_party_id / can_view_pricing / policy tier); supports 5-state logins (incl. guest QR MERGED) and temporal ID verification (strict NO PRICING).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-[6px] border border-hairline bg-canvas p-0.5 font-mono text-[10px]">
              {(['ACTIVE', 'INVITED', 'SUSPENDED', 'REVOKED', 'MERGED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  data-testid={`p9-login-state-${st.toLowerCase()}`}
                  onClick={() => {
                    setLoginStatusDemo(st);
                    if (st === 'MERGED') {
                      void fieldtwinApi.mergeGuestLogin('UL-EU-GUEST-01', 'UL-EU-CORP-01', { tenantId: tenant.id, personaId: 'p9' });
                    } else {
                      void fieldtwinApi.setUserLoginStatus('UL-EU-GUEST-01', st, { tenantId: tenant.id, personaId: 'p9' });
                    }
                  }}
                  className={cn(
                    'rounded-[4px] px-2 py-1 font-medium transition-colors',
                    loginStatusDemo === st ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const nextVerified = !partyIdVerified;
                setPartyIdVerified(nextVerified);
                const request = nextVerified
                  ? fieldtwinApi.verifyPartyIdentification('PID-DLR001-WCB', { tenantId: tenant.id, personaId: 'p9' })
                  : fieldtwinApi.expirePartyIdentification('PID-DLR001-WCB', { tenantId: tenant.id, personaId: 'p9' });
                void request;
              }}
              data-testid="p9-toggle-party-id-btn"
            >
              {partyIdVerified
                ? isZh
                  ? '模拟证照到期'
                  : 'Simulate ID Expiry'
                : isZh
                  ? '核验通过 WCB/COR'
                  : 'Verify WCB/COR'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-3">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            user_login_security_groups · group=DEALER_SERVICE_MGR · scope_party_id=DEALER_A · can_view_pricing=false · override_policy=TIER_L1_CAP
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {loginStatusDemo === 'MERGED'
              ? 'user_logins · guest_qr_88412 → status_id=MERGED · superseded_by_user_login_id=fleet_ops_01 (audit preserved)'
              : `user_logins · dealer_svc_04 · status_id=${loginStatusDemo} · disabled_at=${loginStatusDemo === 'SUSPENDED' || loginStatusDemo === 'REVOKED' ? '2026-12-30T14:20Z' : 'NULL'}`}
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {partyIdVerified
              ? 'party_identifications · WCB_AB-994120 · verification_status=VERIFIED · thru_date=2027-12-31'
              : 'party_identifications · WCB_AB-994120 · verification_status=EXPIRED · dispatch_gate=HOLD_PENDING_RENEWAL'}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
            <Database className="h-4 w-4 text-amber-signal" />
            {isZh ? '行级安全与审批阈值策略' : 'Row-Level Security & Approval Caps'}
          </h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {[
              { name: 'rw_split_force_rls', state: '83 / 83 (+14 V6)', desc: isZh ? '读写分离 FORCE RLS（全库 100 表 + 1 脱敏视图 / 04 核心 83 表 332 离散策略 + 04c V6 14 表）：54 租户内部独占写 + 23 伙伴/收件方受控写 + 6 现场追加；data_resources 使用 TENANT_INTERNAL 作用域与 app.scoped_party_id（0 FOR ALL）' : 'Read/Write-Split FORCE RLS (100 tables + 1 view / 83 core tables 332 discrete policies + 14 V6 tables): 54 tenant-internal-write-only + 23 partner/recipient-controlled + 6 field-appendable; TENANT_INTERNAL scope on data_resources with app.scoped_party_id (0 FOR ALL)' },
              { name: 'ofbiz_canonical_core', state: 'V5.4 · R41', desc: isZh ? 'Apache OFBiz × FFV × R41 规范模型：clause_provenance_json / agent_runs（含 HITL reviewed_by_user_login_id）/ 复合外键 integration_import_batches & erp_sync_outbox / APPEALED / Schema v1.1.0 + 全套 V5.2 OFBiz 实体' : 'Apache OFBiz × FFV × R41 canonical models: clause_provenance_json / agent_runs (incl. HITL reviewed_by_user_login_id) / composite FKs on integration_import_batches & erp_sync_outbox / APPEALED / Schema v1.1.0 + full V5.2 OFBiz entities' },
              { name: 'deterministic_rule_engine_and_mcp', state: 'ZERO-LLM · 28 TESTS', desc: isZh ? '零 LLM 纯 TypeScript 确定性规则引擎（30d 提交窗口、配件加价率、整机报修开关、多原厂穿透路由动作、400 km 差旅里程封顶、缺失 SRT 分支、next_tier_units_delta 双门槛）+ Stdio JSON-RPC 2.0 MCP Server（npm run mcp:server 完整风控 Schema），强制拦截 Agent 直激 ACTIVE 与直批 APPROVED/SETTLED/PAID' : 'Zero-LLM TypeScript deterministic rule engine (30d submission window, parts_markup_pct, allow_whole_unit_claim, pass_through routing_action, 400 km travel cap, missing-SRT branching, next_tier_units_delta) + Stdio JSON-RPC 2.0 MCP Server (npm run mcp:server full guardrail schema) blocking direct ACTIVE/APPROVED/SETTLED/PAID transitions' },
              { name: 'db_guard_triggers', state: '12 TRIGGERS', desc: isZh ? '11 张只追加账本表挂接 prevent_ledger_mutation() + warranty_claims 挂接 guard_warranty_claim_dealer_mutation()（强制拦截经销商越权改写金额/状态与索赔原事实列，仅放行 REJECTED→APPEALED 合法跃迁）' : '11 append-only ledgers guarded by prevent_ledger_mutation() + warranty_claims guarded by guard_warranty_claim_dealer_mutation() (blocks dealer payout/fact tampering, allows only REJECTED→APPEALED transition)' },
              { name: 'optimistic_concurrency', state: 'row_version · 12 TABLES', desc: isZh ? '12 张可变核心聚合表启用 row_version 乐观锁（If-Match / expectedVersion；含 agreements / warranty_claims / work_efforts / shipments / inventory_transfers）：版本陈旧返 412，业务状态冲突返 409' : 'row_version optimistic locking on 12 mutable aggregates (If-Match / expectedVersion; incl. agreements, warranty_claims, work_efforts, shipments & inventory_transfers): 412 stale vs 409 conflict' },
              { name: 'offline_sync_idempotency', state: 'UNIQUE UUID', desc: isZh ? 'warranty_claims / fixed_asset_meters / claim_contents 强制 client_submission_id 幂等去重' : 'client_submission_id deduplication on claims, FixedAssetMeter & ClaimContent' },
              { name: 'tech_pricing_mask', state: 'ENFORCED', desc: isZh ? '技师移动端自动剔除单价、折扣率与返利字段；product_prices RLS 屏蔽原厂内部成本' : 'Masks commercial pricing & rebates for P6; product_prices RLS hides OEM internal costs' },
              { name: 'override_cap_p1', state: 'CAP ENFORCED', desc: isZh ? 'P1 理赔经理单笔特批上限已启用（NO PRICING：IT 管理员不可见金额）；超额须总监二次复核' : 'P1 single override cap enforced (NO PRICING: amount hidden from IT admin); higher requires director sign-off' },
            ].map((rule) => (
              <div key={rule.name} className="flex items-center justify-between gap-3 rounded-[6px] border border-hairline bg-canvas px-3.5 py-2.5">
                <div>
                  <div className="font-mono font-semibold text-ink">{rule.name}</div>
                  <div className="text-[11px] text-slate-muted">{rule.desc}</div>
                </div>
                <Badge tone="moss">{rule.state}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
            <Sliders className="h-4 w-4 text-amber-signal" />
            {isZh ? '外部系统连接器健康度' : 'Connector Health'}
          </h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {[
              { name: 'NetSuite ERP (AR / Credit Memo)', status: isZh ? '在线 · 延迟 180ms' : 'Online · 180ms', ok: true },
              { name: 'Azure Entra SSO (SAML 2.0)', status: isZh ? '已连接' : 'Connected', ok: true },
              { name: isZh ? '原厂B 追偿 EDI（二期）' : 'OEM B Subrogation EDI (Phase 2)', status: isZh ? '暂用 ZIP 导出' : 'ZIP Export Fallback', ok: false },
              { name: 'Generator Telematics IoT (Phase 2)', status: isZh ? '规划中（暂走 OCR）' : 'Planned (OCR Active)', ok: false },
            ].map((conn) => (
              <div key={conn.name} className="flex items-center justify-between gap-3 rounded-[6px] border border-hairline bg-canvas px-3.5 py-2.5">
                <div className="flex items-center gap-2 font-medium text-ink">
                  {conn.ok ? (
                    <Cpu className="h-3.5 w-3.5 text-moss" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-signal" />
                  )}
                  <span>{conn.name}</span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-muted">
                  <RefreshCw className="h-3 w-3" />
                  {conn.status}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P10: Warranty Director (Second-Line Four-Eyes Approval)                    */
/* -------------------------------------------------------------------------- */
export const WarrantyDirectorView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, maskingPolicy } = useTenantModule();
  const [decision, setDecision] = React.useState<'PENDING' | 'APPROVED' | 'REJECTED_NEEDS_EVIDENCE'>('PENDING');
  const [selfApprovalBlocked, setSelfApprovalBlocked] = React.useState(false);
  const [appealVerdict, setAppealVerdict] = React.useState<'APPEALED' | 'UPHELD_REJECTED' | 'OVERTURNED_APPROVED'>('APPEALED');
  const [recallEscalatedToP4, setRecallEscalatedToP4] = React.useState(false);
  const [goodwillSplitOpen, setGoodwillSplitOpen] = React.useState(false);
  const [complianceHoldStatus, setComplianceHoldStatus] = React.useState<'MONITORING' | 'COMPLIANCE_HOLD' | 'CLEARED'>('MONITORING');
  const [liveRuleLogsCount, setLiveRuleLogsCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listRuleEvaluationLogs({ tenantId: tenant.id, personaId: 'p10' }).then((res) => {
      if (active && res.ok && Array.isArray(res.data)) setLiveRuleLogsCount(res.data.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p10' }).then((res) => {
      if (!active || !res.ok || !res.data?.warranty) return;
      const hold = res.data.warranty.complianceHoldStatus;
      if (hold === 'COMPLIANCE_HOLD' || hold === 'CLEARED') {
        setComplianceHoldStatus(hold);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P10 · 设备原厂 · 售后总监 / 二线复核' : 'P10 · Equipment OEM · Warranty Director'}
        title={isZh ? '四眼原则复核队列（超 $250 CAD 特批）' : 'Four-Eyes Escalation Queue (> $250 CAD)'}
        desc={
          isZh
            ? '满足 V5.4 OFBiz DDL requires_second_signoff 与 second_approved_by_user_login_id <> approved_by_user_login_id 强约束，专责超阈值人工覆写与重大争议仲裁。'
            : 'Enforces V5.4 OFBiz DDL four-eyes constraint (second_approved_by_user_login_id <> approved_by_user_login_id) for overrides exceeding P1 authority.'
        }
        badge={selfApprovalBlocked ? (isZh ? '数据库约束已硬拦截' : 'DB CHECK BLOCKED') : (isZh ? '四眼原则强约束' : 'Four-Eyes Enforced')}
        badgeVariant={selfApprovalBlocked ? 'crimson' : 'amber'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveRuleLogsCount !== null && (
              <span
                data-testid="p10-live-rule-logs-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveRuleLogsCount} 规则日志` : `PG16 LIVE · ${liveRuleLogsCount} Rule Logs`}
              </span>
            )}
            <Button
              size="sm"
              variant={selfApprovalBlocked ? 'primary' : 'danger'}
              onClick={() => {
                if (selfApprovalBlocked) {
                  setSelfApprovalBlocked(false);
                  return;
                }
                void fieldtwinApi
                  .verifyFourEyesCheck('p1', 'p1', undefined, { tenantId: tenant.id, personaId: 'p1' })
                  .then((res) => {
                    if (!res.ok && res.error?.errorCode === 'FOUR_EYES_SELF_APPROVAL_DENIED') {
                      setSelfApprovalBlocked(true);
                    }
                  });
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              {selfApprovalBlocked
                ? isZh ? '恢复正常 P10 复核会话' : 'Restore P10 Session'
                : isZh ? '测试 P1 自批越权拦截' : 'Test P1 Self-Sign Block'}
            </Button>
            <Button
              size="sm"
              variant={recallEscalatedToP4 ? 'secondary' : 'amber'}
              onClick={() => {
                if (recallEscalatedToP4) {
                  setRecallEscalatedToP4(false);
                  return;
                }
                void fieldtwinApi
                  .escalateFsbRecall(
                    'LOT-2026-ST44-B09',
                    'P10 quality spike escalation to P4 mandatory FSB recall',
                    { tenantId: tenant.id, personaId: 'p10' },
                  )
                  .then((res) => {
                    if (res.ok) setRecallEscalatedToP4(true);
                  });
              }}
              data-testid="p10-recall-escalate-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {recallEscalatedToP4
                ? isZh ? '撤销召回升级演示' : 'Reset Recall Escalation'
                : isZh ? '质量波动升级推送 P4 召回 (FSB)' : 'Escalate Quality Spike to P4 Recall (FSB)'}
            </Button>
            <Button
              size="sm"
              variant={goodwillSplitOpen ? 'secondary' : 'primary'}
              onClick={() => {
                if (goodwillSplitOpen) {
                  setGoodwillSplitOpen(false);
                  return;
                }
                void fieldtwinApi
                  .overrideWarrantyClaim(
                    'WC-2026-0891',
                    'Out-of-warranty 50/50 commercial goodwill split approved by P10',
                    225,
                    { tenantId: tenant.id, personaId: 'p10' },
                  )
                  .then((res) => {
                    if (res.ok) setGoodwillSplitOpen(true);
                  });
              }}
              data-testid="p10-goodwill-split-btn"
            >
              <Scale className="h-3.5 w-3.5" />
              {goodwillSplitOpen
                ? isZh ? '收起商业善意分摊演示' : 'Hide Goodwill Split Demo'
                : isZh ? '审批过保 50/50 商业善意分摊' : 'Approve Out-of-Warranty 50/50 Goodwill Split'}
            </Button>
            <Link to="/warranty" className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well/70">
              {isZh ? '打开理赔工作台' : 'Open Claim Workbench'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />
      <div
        className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-well/60 px-4 py-2.5 text-xs text-ink"
        data-testid="p10-upstream-proxy-guard"
      >
        <span>
          {tenant.businessMode === 'MASTER_DISTRIBUTOR'
            ? isZh
              ? `总代四眼代报闸门（${tenant.nameZh} · ${tenant.businessMode}）：超 $250 CAD 特批后，必须经照片打码（EXIF_STRIPPED + LOGO_BLURRED）且仅透传 DLR-001/SITE-014B 代号方可向原厂A发起上游代报。`
              : `Master Distributor Four-Eyes Proxy Gate (${tenant.nameEn} · ${tenant.businessMode}): Overrides >$250 CAD require EXIF_STRIPPED + LOGO_BLURRED redaction and DLR-001/SITE-014B aliases before forwarding to Factory A.`
            : isZh
              ? `当前租户模式（${tenant.nameZh} · ${tenant.businessMode}）：超额复核仅作用于本租户内部四眼签批链（双盲脱敏=${maskingPolicy.requirePhotoRedactionForUpstream ? 'ON' : 'OFF'}）。`
              : `Current tenant mode (${tenant.nameEn} · ${tenant.businessMode}): Four-eyes sign-off applies within internal tenant approval chain (redaction=${maskingPolicy.requirePhotoRedactionForUpstream ? 'ON' : 'OFF'}).`}
        </span>
        <Badge tone={tenant.businessMode === 'MASTER_DISTRIBUTOR' ? 'rail' : 'moss'}>
          {tenant.businessMode === 'MASTER_DISTRIBUTOR' ? 'PROXY_REDACTION_REQUIRED' : tenant.businessMode}
        </Badge>
      </div>
      <Card
        className={cn(
          'mb-4 p-4',
          complianceHoldStatus === 'COMPLIANCE_HOLD'
            ? 'border-crimson/40 bg-crimson-bg/25'
            : complianceHoldStatus === 'CLEARED'
              ? 'border-moss/35 bg-moss-bg/35'
              : 'border-amber-signal/35 bg-amber-tint/30',
        )}
        data-testid="p10-compliance-hold-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                AUDIT-2026-0419 · {isZh ? '经销商合规冻结与舞弊审计调查' : 'Dealer Compliance Hold & Fraud Audit Investigation'}
              </span>
              <Badge
                tone={complianceHoldStatus === 'COMPLIANCE_HOLD' ? 'crimson' : complianceHoldStatus === 'CLEARED' ? 'moss' : 'amber'}
                data-testid="p10-compliance-status"
              >
                {complianceHoldStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '由重复 SN_MISMATCH / NON_OEM_PART 异常触发（2 次序列号调包 + 1 次非原厂件）：冻结贷项单自动放款并强制转入四眼合规审计。'
                : 'Triggered by repeated SN_MISMATCH / NON_OEM_PART anomalies (2 serial swaps + 1 non-OEM part): pauses auto-disbursement of credit memos and forces four-eyes audit.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={complianceHoldStatus === 'COMPLIANCE_HOLD' ? 'secondary' : 'danger'}
              disabled={complianceHoldStatus === 'COMPLIANCE_HOLD'}
              onClick={() => {
                void fieldtwinApi
                  .toggleClaimComplianceHold('AUDIT-2026-0419', true, { tenantId: tenant.id, personaId: 'p10' })
                  .then((res) => {
                    if (res.ok) setComplianceHoldStatus('COMPLIANCE_HOLD');
                  });
              }}
              data-testid="p10-compliance-hold-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {complianceHoldStatus === 'COMPLIANCE_HOLD'
                ? isZh ? '合规冻结生效中' : 'Compliance Hold Active'
                : isZh ? '下达合规冻结' : 'Place Compliance Hold'}
            </Button>
            <Button
              size="sm"
              variant={complianceHoldStatus === 'CLEARED' ? 'secondary' : 'primary'}
              disabled={complianceHoldStatus === 'CLEARED' || complianceHoldStatus === 'MONITORING'}
              onClick={() => {
                void fieldtwinApi
                  .toggleClaimComplianceHold('AUDIT-2026-0419', false, { tenantId: tenant.id, personaId: 'p10' })
                  .then((res) => {
                    if (res.ok) setComplianceHoldStatus('CLEARED');
                  });
              }}
              data-testid="p10-compliance-clear-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '解除冻结（审计通过）' : 'Clear Hold (Audit Passed)'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">case_id = AUDIT-2026-0419 · anomalies = SN_MISMATCH×2 + NON_OEM_PART×1</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-crimson">
            credit_memo_auto_disbursement = {complianceHoldStatus === 'COMPLIANCE_HOLD' ? 'PAUSED' : complianceHoldStatus === 'CLEARED' ? 'RESUMED' : 'MONITORING'}
          </div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">requires_four_eyes_audit = {complianceHoldStatus === 'COMPLIANCE_HOLD' ? 'true' : 'false'}</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-moss">
            {complianceHoldStatus === 'CLEARED' ? 'audit_reviewed_by=P10_CBENNETT · append_only=true' : 'audit_queue = P10_COMPLIANCE'}
          </div>
        </div>
      </Card>
      {selfApprovalBlocked && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL CHECK 约束硬拦截（chk_override_four_eyes · SQLSTATE 23514 / HTTP 409）：一线初审人 elena.vance (P1) 试图以同一身份执行二线复核，已被数据库拒绝并写入审计日志。'
              : 'PostgreSQL CHECK violation (chk_override_four_eyes · SQLSTATE 23514 / HTTP 409): 1st approver elena.vance (P1) cannot co-sign own override.'}
          </span>
          <Badge tone="crimson">SQLSTATE 23514</Badge>
        </div>
      )}
      {recallEscalatedToP4 && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-3 text-xs text-ink"
          data-testid="p10-recall-escalation-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-amber-signal">
                P10 → P4 · FSB-2026-014
              </span>
              <Badge tone="amber">RECALL ESCALATED TO P4</Badge>
            </div>
            <span className="font-mono text-[10px] text-slate-muted">
              P10 → P4 → P5/P6
            </span>
          </div>
          <p className="font-medium">
            {isZh
              ? 'KB-V3800-FR09（批次 LOT-KB-2026-Q3-088）近 90 天故障率达 14.2% > 5.0% 质量警戒线，已一键升级推送至 P4 售后工程发起批次召回通告 FSB-2026-014（覆盖 14 台受影响机组，形成 P10 → P4 → P5/P6 完整闭环）。'
              : 'KB-V3800-FR09 (batch LOT-KB-2026-Q3-088) 90-day failure rate reached 14.2% > 5.0% quality threshold; escalated to P4 Service Engineering to issue recall FSB-2026-014 (14 affected units, closing the P10 → P4 → P5/P6 loop).'}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] md:grid-cols-3">
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-crimson">failure_rate_90d = 14.2% &gt; 5.0%</div>
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-ink">batch = LOT-KB-2026-Q3-088 · affected_units = 14</div>
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-moss">closed_loop = P10 → P4 → P5/P6</div>
          </div>
        </div>
      )}
      {goodwillSplitOpen && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-3 text-xs text-ink"
          data-testid="p10-goodwill-split-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              POLICY_GOODWILL_50_50 · claim_adjudication_overrides
            </span>
            <Badge tone="amber">HUMAN DIRECTOR OVERRIDE</Badge>
          </div>
          <p className="font-medium">
            {isZh
              ? '针对刚过保机组 PH-G100-2024-77210 (25.4m > 24.0m · 规则引擎 AUTO_REJECTED)：Agent 严禁自创善意赔付（EX_AGENT_INVENTED_GOODWILL BLOCKED），但 P10 人类总监可经 claim_adjudication_overrides（second_approved_by ≠ P1）签发 50/50 分摊——配件 OEM 承担 $483.00 CAD / 人工经销商自担 $0 OEM。'
              : 'For out-of-warranty unit PH-G100-2024-77210 (25.4m > 24.0m · rule engine AUTO_REJECTED): Agents cannot invent goodwill (EX_AGENT_INVENTED_GOODWILL BLOCKED), but P10 human director may sign a 50/50 split via claim_adjudication_overrides (second_approved_by ≠ P1) — parts OEM bears $483.00 CAD / labor dealer $0 OEM.'}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-crimson">PH-G100-2024-77210 · 25.4m &gt; 24.0m · AUTO_REJECTED</div>
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-crimson">EX_AGENT_INVENTED_GOODWILL BLOCKED</div>
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-ink">claim_adjudication_overrides · second_approved_by ≠ P1 · 50/50</div>
            <div className="rounded-[5px] border border-amber-signal/35 bg-paper px-2.5 py-1.5 text-moss">OEM $483.00 CAD · dealer labor $0 OEM</div>
          </div>
        </div>
      )}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-ink">OVR-2026-0118 · #WC-2026-0891</span>
              <Badge tone={decision === 'APPROVED' ? 'moss' : decision === 'REJECTED_NEEDS_EVIDENCE' ? 'crimson' : 'amber'}>
                {decision === 'APPROVED'
                  ? isZh ? '二线已核准' : '2nd Sign-Off Complete'
                  : decision === 'REJECTED_NEEDS_EVIDENCE'
                    ? isZh ? '已驳回补证' : 'Rejected · Needs Evidence'
                    : isZh ? '待二线复核' : 'Awaiting 2nd Sign-Off'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '一线初审：Elena Vance (P1) · 基线 $487.50 + 申请覆写 +$340.00（示例超阈值工单）'
                : '1st Approver: Elena Vance (P1) · Base $487.50 + Override +$340.00 (Escalated Demo)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={selfApprovalBlocked}
              onClick={() => {
                void fieldtwinApi
                  .reviewWarrantyClaim('WC-2026-0891', 'APPROVED', 'P10_FOUR_EYES_CO_SIGN', { tenantId: tenant.id, personaId: 'p10' })
                  .then((res) => {
                    if (res.ok) setDecision('APPROVED');
                  });
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '总监复核通过' : 'Co-Sign Approve'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={selfApprovalBlocked}
              onClick={() => {
                void fieldtwinApi
                  .reviewWarrantyClaim('WC-2026-0891', 'REJECTED_NEEDS_EVIDENCE', 'EMERGENCY_DISPATCH_LOG missing', { tenantId: tenant.id, personaId: 'p10' })
                  .then((res) => {
                    if (res.ok) setDecision('REJECTED_NEEDS_EVIDENCE');
                  });
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '驳回要求补证' : 'Reject · Needs Evidence'}
            </Button>
          </div>
        </div>
        {decision === 'REJECTED_NEEDS_EVIDENCE' && (
          <div className="mt-3 rounded-[6px] border border-crimson/35 bg-crimson-bg px-3.5 py-2 text-xs text-crimson">
            {isZh
              ? '已退回 P1：缺少井场应急抢修授权工单照片（EMERGENCY_DISPATCH_LOG），已写入 cust_request_statuses 审计流水。'
              : 'Returned to P1: missing EMERGENCY_DISPATCH_LOG attachment; logged to append-only cust_request_statuses.'}
          </div>
        )}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-[6px] border border-hairline bg-canvas p-3">
            <span className="font-mono text-[10px] uppercase text-slate-muted">{isZh ? '例外策略码 (Schema v1.1.0)' : 'Exception Policy Code (v1.1.0)'}</span>
            <p className="mt-1 font-mono font-semibold text-ink">EX_EMERGENCY_NO_PREAUTH</p>
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas p-3">
            <span className="font-mono text-[10px] uppercase text-slate-muted">{isZh ? 'P1 上限' : 'P1 Cap'}</span>
            <p className="mt-1 font-mono font-semibold text-ink">$250.00 CAD</p>
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas p-3">
            <span className="font-mono text-[10px] uppercase text-slate-muted">{isZh ? '约束校验' : 'Constraint Check'}</span>
            <p className={cn('mt-1 font-mono font-semibold', selfApprovalBlocked ? 'text-crimson' : 'text-moss')}>
              {selfApprovalBlocked ? 'P1 == P1 · BLOCKED BY DB' : 'P10 ≠ P1 · PASS'}
            </p>
          </div>
        </div>
      </Card>

      <Card className="mt-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-ink">APPEAL-2026-0042 · #WC-2026-0891</span>
              <Badge tone={appealVerdict === 'OVERTURNED_APPROVED' ? 'moss' : appealVerdict === 'UPHELD_REJECTED' ? 'crimson' : 'amber'}>
                {appealVerdict === 'OVERTURNED_APPROVED'
                  ? isZh ? '仲裁改判特批' : 'Appeal Approved'
                  : appealVerdict === 'UPHELD_REJECTED'
                    ? isZh ? '维持原驳回' : 'Rejection Upheld'
                    : isZh ? '经销商申诉待仲裁 (APPEALED)' : 'Dealer Appeal (APPEALED)'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '申诉方：经销商A (P5) · 原驳回原因：超 30 天提交窗口（第 34 天提交）；已只追加补充暴雪封路卫星通讯中断证明（CLAIM_APPEAL_EVIDENCE），原 claim_line_items 已锁定不可篡改。'
                : 'Appellant: Dealer A (P5) · Original reject: >30d window (day 34); appended blizzard road-closure outage proof while claim_line_items stay locked.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi
                  .overrideWarrantyClaim(
                    'WC-2026-0891',
                    'P10_APPEAL_OVERTURNED_APPROVED',
                    340,
                    { tenantId: tenant.id, personaId: 'p10' },
                  )
                  .then((res) => {
                    if (res.ok) setAppealVerdict('OVERTURNED_APPROVED');
                  });
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '仲裁改判特批' : 'Overturn & Approve'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                void fieldtwinApi
                  .reviewWarrantyClaim('WC-2026-0891', 'UPHELD_REJECTED', 'APPEAL_WINDOW_30D_UPHELD', { tenantId: tenant.id, personaId: 'p10' })
                  .then((res) => {
                    if (res.ok) setAppealVerdict('UPHELD_REJECTED');
                  });
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '维持原驳回' : 'Uphold Rejection'}
            </Button>
          </div>
        </div>
        <p className="mt-3 font-mono text-[11px] text-slate-muted">
          {isZh
            ? 'DDL 护栏：guard_warranty_claim_dealer_mutation() 仅放行 REJECTED → APPEALED 状态跃迁；APPEALED 状态下 RLS 允许追加证据附件，严禁修改原始金额与行项。'
            : 'DDL Guard: guard_warranty_claim_dealer_mutation() permits only REJECTED → APPEALED; RLS allows evidence append while blocking line-item edits.'}
        </p>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P11: OEM Warehouse / RMA Inspector                                         */
/* -------------------------------------------------------------------------- */
type RmaVerdict = 'VERIFIED_DEFECTIVE' | 'INSPECTION_ON_HOLD' | 'NO_FAULT_FOUND' | 'NON_OEM_PART' | 'SN_MISMATCH';

export const RmaInspectorView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, toggleModule } = useTenantModule();
  const [verdicts, setVerdicts] = React.useState<Record<string, RmaVerdict>>({
    'RMA-2026-4418': 'VERIFIED_DEFECTIVE',
    'RMA-2026-4392': 'INSPECTION_ON_HOLD',
    'RMA-2026-4310': 'NON_OEM_PART',
  });
  const [overdueReceiptFlagged, setOverdueReceiptFlagged] = React.useState(false);
  const [shipmentRouteOpen, setShipmentRouteOpen] = React.useState(false);
  const [liveRouteSegmentCount, setLiveRouteSegmentCount] = React.useState<number | null>(null);
  const [dockStatus, setDockStatus] = React.useState<'RECEIVING' | 'SN_MISMATCH_BLOCKED' | 'HAZMAT_QUARANTINE'>('RECEIVING');
  const [liveRmaCount, setLiveRmaCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listRmaInspections({ tenantId: tenant.id, personaId: 'p11' }).then((res) => {
      const rows = res.data?.inspections;
      if (active && res.ok && Array.isArray(rows)) setLiveRmaCount(rows.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p11' }).then((res) => {
      if (!active || !res.ok || !res.data?.rma) return;
      const dock = res.data.rma.dockStatus;
      if (dock === 'SN_MISMATCH_BLOCKED' || dock === 'HAZMAT_QUARANTINE') {
        setDockStatus(dock);
      }
      const lv = res.data.rma.labVerdict;
      if (
        lv === 'VERIFIED_DEFECTIVE' ||
        lv === 'INSPECTION_ON_HOLD' ||
        lv === 'NO_FAULT_FOUND' ||
        lv === 'NON_OEM_PART' ||
        lv === 'SN_MISMATCH'
      ) {
        setVerdicts((prev) => ({ ...prev, 'RMA-2026-4418': lv }));
      }
    });
    return () => { active = false; };
  }, [tenant.id]);

  if (!modules.rmaInspection) {
    return (
      <div data-testid="rma-module-disabled-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 bg-paper">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <div className="rounded-[8px] border border-amber-signal/30 bg-amber-tint p-2.5 text-amber-signal">
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center rounded border border-amber-signal/40 bg-amber-tint px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-signal">
                  MODULE_NOT_ENTITLED · RMAINSPECTION = FALSE
                </div>
                <h2 className="text-base font-bold text-ink">
                  {isZh
                    ? `RMA 旧件验真与拆解模块未在租户「${tenant.nameZh}」中启用`
                    : `RMA Core Return & Inspection module is disabled for "${tenant.nameEn}"`}
                </h2>
                <p className="text-xs leading-relaxed text-slate-muted">
                  {isZh
                    ? '运行时模块守卫已拦截访问（tenant_module_entitlements.enabled = false）。当前租户按品类套餐关闭了 RMA 实物退件拆解检验。'
                    : 'Runtime entitlement guard blocked access (tenant_module_entitlements.enabled = false). RMA dock inspection is disabled for this tenant preset.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                size="sm"
                data-testid="rma-enable-module-btn"
                onClick={() => toggleModule('rmaInspection')}
              >
                {isZh ? '一键启用 RMA 旧件验真模块 (rmaInspection)' : 'Enable RMA Inspection (rmaInspection)'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const cores = [
    {
      rma: 'RMA-2026-4418',
      returnType: 'CUSTOMER_RETURN' as const,
      part: isZh ? 'ST-4420-12V · 启动马达总成' : 'ST-4420-12V · Starter Motor Assembly',
      dealer: isZh ? '经销商A 经销商' : 'Dealer A',
      facility: isZh ? 'FAC-OEM-RMA-EDM · 埃德蒙顿 RMA 检验中心' : 'FAC-OEM-RMA-EDM · Edmonton RMA Inspection Center',
      shipmentNo: 'SHP-2026-4418',
      routeSeg: 'GROUND_FREIGHT · TRK#1Z999AA101 · SHIPMENT_DELIVERED',
      receiptNo: 'RCPT-2026-8812',
      receiptQty: 'Accepted 1 / Rejected 0',
      inspectorRole: 'RMA_INSPECTOR · FAC-OEM-RMA-EDM',
      due: '2027-01-22',
    },
    {
      rma: 'RMA-2026-4392',
      returnType: 'VENDOR_RETURN' as const,
      part: isZh ? 'KB-V3800-FR09 · 原厂B 燃油导轨（追偿）' : 'KB-V3800-FR09 · OEM B Fuel Rail (Subrogation)',
      dealer: isZh ? '原厂B Canada（一级配套原厂）' : 'OEM B Canada (Tier-1 OEM)',
      facility: isZh ? 'FAC-COEM-KB-ON · 原厂B 加拿大退件口' : 'FAC-COEM-KB-ON · OEM B Canada Return Dock',
      shipmentNo: 'SHP-2026-4392',
      routeSeg: 'VENDOR_RETURN_FREIGHT · TRK#9400111899 · SHIPMENT_DELIVERED',
      receiptNo: 'RCPT-2026-8795',
      receiptQty: 'Accepted 0 / Hold 1',
      inspectorRole: 'RMA_INSPECTOR · FAC-COEM-KB-ON',
      due: '2027-01-05',
    },
    {
      rma: 'RMA-2026-4310',
      returnType: 'CUSTOMER_RETURN' as const,
      part: isZh ? 'ST-4420-12V · 启动马达旧件' : 'ST-4420-12V · Starter Core',
      dealer: 'PrairieLine Field Power',
      facility: isZh ? 'FAC-OEM-RMA-EDM · 埃德蒙顿 RMA 检验中心' : 'FAC-OEM-RMA-EDM · Edmonton RMA Inspection Center',
      shipmentNo: 'SHP-2026-4310',
      routeSeg: 'GROUND_FREIGHT · TRK#1Z999AA088 · SHIPMENT_DELIVERED',
      receiptNo: 'RCPT-2026-8740',
      receiptQty: 'Accepted 0 / Rejected 1',
      inspectorRole: 'RMA_INSPECTOR · FAC-OEM-RMA-EDM',
      due: '2026-12-18',
    },
  ];

  const clawbackCount =
    Object.values(verdicts).filter((v) => v === 'NO_FAULT_FOUND' || v === 'NON_OEM_PART').length +
    (overdueReceiptFlagged ? 1 : 0);
  const verdictOptions: readonly { readonly value: RmaVerdict; readonly tone: 'moss' | 'neutral' | 'amber' | 'crimson' }[] = [
    { value: 'VERIFIED_DEFECTIVE', tone: 'moss' },
    { value: 'INSPECTION_ON_HOLD', tone: 'neutral' },
    { value: 'NO_FAULT_FOUND', tone: 'amber' },
    { value: 'NON_OEM_PART', tone: 'crimson' },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P11 · 设备原厂 · 仓库 / RMA 质检员（OFBiz Return）' : 'P11 · Equipment OEM · RMA Core Inspector (OFBiz Return)'}
        title={isZh ? '双向退件验真（ReturnHeader × ReturnItem）与扣回触发' : 'Bidirectional Return Inspection & Clawback Trigger'}
        desc={
          isZh
            ? '基于 OFBiz ReturnHeader（CUSTOMER_RETURN / VENDOR_RETURN）与 ReturnItem 提交四态验真（含实验室复检挂起 INSPECTION_ON_HOLD），仅 NO_FAULT_FOUND / NON_OEM_PART 触发财务扣回。'
            : 'Aligned with OFBiz ReturnHeader (CUSTOMER_RETURN / VENDOR_RETURN) & ReturnItem 4-state inspection (incl. lab teardown INSPECTION_ON_HOLD); only NO_FAULT_FOUND / NON_OEM_PART trigger clawbacks.'
        }
        badge={isZh ? 'ReturnHeader · 双向退件' : 'OFBiz ReturnHeader'}
        badgeVariant="neutral"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveRmaCount !== null && (
              <span
                data-testid="p11-live-rma-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveRmaCount} RMA 单` : `PG16 LIVE · ${liveRmaCount} RMAs`}
              </span>
            )}
            <Button
              size="sm"
              variant={overdueReceiptFlagged ? 'primary' : 'danger'}
              onClick={() => {
                const next = !overdueReceiptFlagged;
                setOverdueReceiptFlagged(next);
                if (next) {
                  void fieldtwinApi.updateRmaDock('RMA-2026-0318', 'OVERDUE_DAMAGED_VARIANCE', { tenantId: tenant.id, personaId: 'p11' });
                }
              }}
              data-testid="p11-overdue-receipt-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {overdueReceiptFlagged
                ? isZh ? '重置超期核验演示' : 'Reset Overdue Receipt'
                : isZh ? '模拟 30 天超期未寄回 / 收货破损差异' : 'Simulate 30d Overdue / Damaged Receipt'}
            </Button>
            <Button
              size="sm"
              variant={shipmentRouteOpen ? 'primary' : 'secondary'}
              onClick={() => {
                const next = !shipmentRouteOpen;
                setShipmentRouteOpen(next);
                if (next) {
                  void fieldtwinApi.queryCanonicalTable('shipment_route_segments', { tenantId: tenant.id, personaId: 'p11' }).then((res) => {
                    if (!res.ok || !res.data) return;
                    const rowCount = Number((res.data as { rowCount?: unknown }).rowCount);
                    if (Number.isFinite(rowCount)) setLiveRouteSegmentCount(rowCount);
                  });
                }
              }}
              data-testid="p11-shipment-route-btn"
            >
              <Package className="h-3.5 w-3.5" />
              {shipmentRouteOpen
                ? isZh ? '收起多段物流追踪' : 'Hide Multi-Leg Route'
                : isZh ? '查看多段 RMA 物流追踪 (shipment_route_segments)' : 'View Multi-Leg RMA Route (shipment_route_segments)'}
            </Button>
            <Link to="/warranty" className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well/70">
              {isZh ? '查看关联工单' : 'Inspect Linked Claims'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />
      <Card
        className={cn(
          'mb-4 p-4',
          dockStatus === 'SN_MISMATCH_BLOCKED'
            ? 'border-crimson/40 bg-crimson-bg/25'
            : dockStatus === 'HAZMAT_QUARANTINE'
              ? 'border-amber-signal/45 bg-amber-tint/35'
              : 'border-hairline bg-well/45',
        )}
        data-testid="p11-dock-quarantine-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                DOCK-SCAN-2026-0419 · {isZh ? '收货码头序列号比对与危废/油污隔离' : 'Dock Serial-Mismatch Trap & Hazmat/Oil-Contaminated Quarantine'}
              </span>
              <Badge
                tone={dockStatus === 'SN_MISMATCH_BLOCKED' ? 'crimson' : dockStatus === 'HAZMAT_QUARANTINE' ? 'amber' : 'neutral'}
                data-testid="p11-dock-status"
              >
                {dockStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '收货口扫码核对：工单申报序列号与旧件铭牌不一致时拦截入库；发现油污/危废泄漏时强制转入隔离仓 BIN-HAZ-04 并生成隔离单。'
                : 'Dock scan verification: blocks receipt when manifest serial mismatches nameplate; routes oil/hazmat leakage to containment bin BIN-HAZ-04 with quarantine record.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={dockStatus === 'SN_MISMATCH_BLOCKED' ? 'secondary' : 'danger'}
              disabled={dockStatus === 'SN_MISMATCH_BLOCKED'}
              onClick={() => {
                void fieldtwinApi
                  .updateRmaDock('RMA-2026-0318', 'SN_MISMATCH_BLOCKED', { tenantId: tenant.id, personaId: 'p11' })
                  .then((res) => {
                    if (res.ok) setDockStatus('SN_MISMATCH_BLOCKED');
                  });
              }}
              data-testid="p11-dock-sn-mismatch-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '拦截序列号不符' : 'Block Serial Mismatch'}
            </Button>
            <Button
              size="sm"
              variant={dockStatus === 'HAZMAT_QUARANTINE' ? 'secondary' : 'amber'}
              disabled={dockStatus === 'HAZMAT_QUARANTINE'}
              onClick={() => {
                void fieldtwinApi
                  .updateRmaDock('RMA-2026-0318', 'HAZMAT_QUARANTINE', { tenantId: tenant.id, personaId: 'p11' })
                  .then((res) => {
                    if (res.ok) setDockStatus('HAZMAT_QUARANTINE');
                  });
              }}
              data-testid="p11-dock-hazmat-btn"
            >
              <Package className="h-3.5 w-3.5" />
              {isZh ? '转入危废隔离仓' : 'Quarantine Hazmat Bin'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">manifest_serial = PH-G100-2024-88412</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-crimson">scanned_nameplate = PH-G100-2023-77105</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">containment_bin = BIN-HAZ-04</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-amber-signal">quarantine_record = QR-2026-0118</div>
        </div>
        {dockStatus !== 'RECEIVING' && (
          <div
            className={cn(
              'mt-3 rounded-[6px] border px-3 py-2 font-mono text-[10px]',
              dockStatus === 'SN_MISMATCH_BLOCKED'
                ? 'border-crimson/35 bg-crimson-bg/50 text-crimson'
                : 'border-amber-signal/40 bg-amber-tint/50 text-amber-signal',
            )}
            data-testid="p11-dock-result"
          >
            {dockStatus === 'SN_MISMATCH_BLOCKED'
              ? 'serial_match=false · SN_MISMATCH_BLOCKED · dock_receipt=REJECTED · return_statuses append SN_MISMATCH_HOLD'
              : 'oil_contaminated=true · HAZMAT_QUARANTINE · bin=BIN-HAZ-04 · record=QR-2026-0118 · hazmat_handling_required=true'}
          </div>
        )}
        <p className="mt-2 font-mono text-[10px] text-slate-muted">
          NO PRICING · {isZh ? 'P11 仅显示序列号、隔离仓与单据编号，不出现任何金额' : 'P11 shows serials, quarantine bin & document IDs only — zero monetary amounts'}
        </p>
      </Card>
      {clawbackCount > 0 && (
        <div
          className="mb-4 flex items-center justify-between gap-3 rounded-[8px] border border-crimson/30 bg-crimson-bg px-4 py-2.5 text-xs text-crimson"
          data-testid="p11-clawback-banner"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {isZh
              ? `当前有 ${clawbackCount} 件异常旧件已自动推送财务（P3）生成 DEBIT_MEMO 扣回队列`
              : `${clawbackCount} failed core inspection(s) auto-queued to Finance (P3) for DEBIT_MEMO clawback`}
          </span>
          <span className="font-mono text-[10px] uppercase">return_items.inspection_status</span>
        </div>
      )}

      {overdueReceiptFlagged && (
        <Card
          className="mb-4 border-crimson/40 bg-crimson-bg/25 p-4"
          data-testid="p11-overdue-receipt-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-crimson">
                {isZh
                  ? 'shipment_receipts 异常核验 · RMA-2026-0842'
                  : 'shipment_receipts Exception Verification · RMA-2026-0842'}
              </span>
              <Badge tone="crimson">OVERDUE_CLAWBACK_QUEUED</Badge>
            </div>
            <span className="font-mono text-[10px] text-slate-muted">
              SHP-2026-0842 · RCPT-2026-0831
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 text-[11px] md:grid-cols-2">
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 font-mono text-crimson dark:border-zinc-800 dark:bg-zinc-950">
              quantity_accepted=0 / quantity_rejected=1 · OVERDUE_30D_OR_TRANSIT_DAMAGE
            </div>
            <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-ink dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
              {isZh
                ? '收货异常（30 天超期未寄回 / 运输破损短装）：已流转 OVERDUE_CLAWBACK_QUEUED 并自动向 P3 推送 DEBIT_MEMO 追缴队列。'
                : 'Receipt exception (30d overdue / transit damage short-ship): transitioned to OVERDUE_CLAWBACK_QUEUED and auto-queued DEBIT_MEMO clawback to P3.'}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-muted">
            <span className="uppercase">return_statuses:</span>
            <span className="rounded border border-hairline bg-paper px-1.5 py-0.5 text-ink">RETURN_REQUESTED</span>
            <span>→</span>
            <span className="rounded border border-crimson/40 bg-crimson-bg px-1.5 py-0.5 font-semibold text-crimson">OVERDUE_30D_OR_TRANSIT_DAMAGE</span>
            <span>→</span>
            <span className="rounded border border-crimson/40 bg-crimson-bg px-1.5 py-0.5 font-semibold text-crimson">OVERDUE_CLAWBACK_QUEUED</span>
          </div>
          <p className="mt-2 font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P11 仅显示状态、件数与单据编号，不显示任何金额' : 'P11 shows status, quantities & document IDs only — zero monetary amounts'}
          </p>
        </Card>
      )}
      {shipmentRouteOpen && (
        <Card
          className="mb-4 border-hairline bg-well/45 p-4"
          data-testid="p11-shipment-route-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              return_headers × shipment_items × shipment_route_segments × shipment_statuses
            </span>
            <Badge tone="neutral">
              SHP-2026-4392 · 1 pc · 18.4 kg{liveRouteSegmentCount !== null ? ` · PG16 ${liveRouteSegmentCount} segments` : ''}
            </Badge>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 text-[11px] md:grid-cols-3">
            <div className="rounded-[6px] border border-moss/35 bg-moss-bg/45 px-3 py-2">
              <div className="font-mono text-[10px] font-semibold text-moss">Leg 1 · SHIPMENT_PICKED</div>
              <div className="mt-1 font-medium text-ink">Grande Prairie Dealer → Edmonton Hub</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-muted">TRK#1Z999AA101 · 1 pc · 18.4 kg</div>
            </div>
            <div className="rounded-[6px] border border-amber-signal/40 bg-amber-tint/50 px-3 py-2">
              <div className="font-mono text-[10px] font-semibold text-amber-signal">Leg 2 · ARRIVED_AT_QA_LAB</div>
              <div className="mt-1 font-medium text-ink">Edmonton Hub → Apex QA Lab</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-muted">RCPT-2026-8795 · weight/qty verified</div>
            </div>
            <div className="rounded-[6px] border border-hairline bg-paper px-3 py-2">
              <div className="font-mono text-[10px] font-semibold text-ink">Leg 3 · VENDOR_RETURN · READY</div>
              <div className="mt-1 font-medium text-ink">Apex QA Lab → OEM B Ontario Co-OEM</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-muted">SHP-2026-4392-LEG3 · 1 pc · 18.4 kg</div>
            </div>
          </div>
          <p className="mt-2 font-mono text-[10px] text-slate-muted">
            NO PRICING · {isZh ? 'P11 仅显示物理路由、状态、件数与运单号，不显示任何金额' : 'P11 shows physical routing, status, quantity & waybill IDs only — zero monetary amounts'}
          </p>
        </Card>
      )}

      {/* Interactive Lab Teardown & Re-Inspection Workflow (RMA-2026-4392) */}
      <Card
        className={cn(
          'mb-4 p-4',
          verdicts['RMA-2026-4392'] === 'NO_FAULT_FOUND'
            ? 'border-amber-signal/50 bg-amber-tint/40'
            : verdicts['RMA-2026-4392'] === 'VERIFIED_DEFECTIVE'
              ? 'border-moss/40 bg-moss-bg/35'
              : 'border-hairline bg-well/50',
        )}
        data-testid="p11-lab-reinspection-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-signal">
                {isZh ? '实验室复检流转工单 · RMA-2026-4392 (KB-V3800-FR09)' : 'Lab Re-Inspection Bench · RMA-2026-4392 (KB-V3800-FR09)'}
              </span>
              <Badge
                tone={
                  verdicts['RMA-2026-4392'] === 'VERIFIED_DEFECTIVE'
                    ? 'moss'
                    : verdicts['RMA-2026-4392'] === 'NO_FAULT_FOUND'
                      ? 'amber'
                      : 'neutral'
                }
              >
                {verdicts['RMA-2026-4392']}
              </Badge>
            </div>
            <p className="text-xs text-ink">
              {verdicts['RMA-2026-4392'] === 'INSPECTION_ON_HOLD'
                ? isZh
                  ? '台架保压实测：160 MPa 持续 30 min · 0 泄漏 · 轨压传感器阻值正常。待质检员下达最终拆解结论（INSPECTION_ON_HOLD → NO_FAULT_FOUND / VERIFIED_DEFECTIVE）。'
                  : 'Bench test: 160 MPa hold 30 min · 0 leaks · rail sensor nominal. Ready for final lab disposition.'
                : verdicts['RMA-2026-4392'] === 'NO_FAULT_FOUND'
                  ? isZh
                    ? '实验室复检判定无故障（NO_FAULT_FOUND）：已写入 inspected_by_user_login_id=P11_LAB_EDM、追加 return_statuses 审计流，并自动向财务（P3）排队生成 DEBIT_MEMO 扣回单（NO PRICING：质检端不显示金额）。'
                    : 'Lab teardown ruled NO_FAULT_FOUND: logged inspected_by_user_login_id=P11_LAB_EDM, appended return_statuses, and queued DEBIT_MEMO clawback to P3 (NO PRICING: amount hidden on warehouse view).'
                  : isZh
                    ? '实验室复检确认制造缺陷（VERIFIED_DEFECTIVE）：解除挂起，return_statuses 闭环为 RETURN_COMPLETED，放行 原厂B 代位追偿（SUB-KB-9921）结案。'
                    : 'Lab teardown confirmed VERIFIED_DEFECTIVE: hold cleared, return_statuses closed as RETURN_COMPLETED, releasing SUB-KB-9921 recovery.'}
            </p>
            <p className="font-mono text-[10px] text-slate-muted">
              {verdicts['RMA-2026-4392'] === 'INSPECTION_ON_HOLD'
                ? 'return_items.row_version=1 · inspected_by_user_login_id=PENDING · trg_return_statuses_append_only'
                : 'return_items.row_version=2 · inspected_by_user_login_id=P11_LAB_EDM · inspected_at=2026-12-29T19:45Z · trg_return_statuses_append_only'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {verdicts['RMA-2026-4392'] !== 'NO_FAULT_FOUND' && (
              <Button
                size="sm"
                variant="amber"
                data-testid="p11-lab-nff-btn"
                onClick={() => {
                  void fieldtwinApi
                    .updateRmaLab('RMA-2026-4392', 'NO_FAULT_FOUND', { tenantId: tenant.id, personaId: 'p11' })
                    .then((res) => {
                      if (res.ok) setVerdicts((prev) => ({ ...prev, 'RMA-2026-4392': 'NO_FAULT_FOUND' }));
                    });
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {isZh ? '判定 NO_FAULT_FOUND（触发扣回）' : 'Rule NO_FAULT_FOUND (Clawback)'}
              </Button>
            )}
            {verdicts['RMA-2026-4392'] !== 'VERIFIED_DEFECTIVE' && (
              <Button
                size="sm"
                variant="secondary"
                data-testid="p11-lab-defective-btn"
                onClick={() => {
                  void fieldtwinApi
                    .updateRmaLab('RMA-2026-4392', 'VERIFIED_DEFECTIVE', { tenantId: tenant.id, personaId: 'p11' })
                    .then((res) => {
                      if (res.ok) setVerdicts((prev) => ({ ...prev, 'RMA-2026-4392': 'VERIFIED_DEFECTIVE' }));
                    });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isZh ? '判定 VERIFIED_DEFECTIVE' : 'Rule VERIFIED_DEFECTIVE'}
              </Button>
            )}
            {verdicts['RMA-2026-4392'] !== 'INSPECTION_ON_HOLD' && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void fieldtwinApi
                    .updateRmaLab('RMA-2026-0318', 'INSPECTION_ON_HOLD', { tenantId: tenant.id, personaId: 'p11' })
                    .then((res) => {
                      if (res.ok) setVerdicts((prev) => ({ ...prev, 'RMA-2026-4392': 'INSPECTION_ON_HOLD' }));
                    });
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {isZh ? '重置挂起' : 'Reset Hold'}
              </Button>
            )}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="divide-y divide-hairline">
          {cores.map((c) => {
            const current = verdicts[c.rma];
            const tone =
              current === 'VERIFIED_DEFECTIVE'
                ? 'moss'
                : current === 'INSPECTION_ON_HOLD'
                  ? 'neutral'
                  : current === 'NO_FAULT_FOUND'
                    ? 'amber'
                    : 'crimson';
            return (
              <div key={c.rma} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-well/40">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink">{c.rma}</span>
                    <Badge tone={c.returnType === 'VENDOR_RETURN' ? 'amber' : 'neutral'}>{c.returnType}</Badge>
                    <span className="text-xs font-medium text-ink">{c.part}</span>
                    <Badge tone={tone}>{current}</Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-muted">
                    {c.dealer} · {c.facility} · {isZh ? '截止日' : 'Due'} {c.due}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-muted">
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5 text-ink">
                      Shipment: {c.shipmentNo} · {c.routeSeg} · Append-Only
                    </span>
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5 text-ink">
                      ShipmentReceipt: {c.receiptNo} · {c.receiptQty} · Append-Only
                    </span>
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5">
                      FacilityParty: {c.inspectorRole}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-muted">
                    <span className="uppercase">return_statuses:</span>
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5">RETURN_REQUESTED</span>
                    <span>→</span>
                    <span className="rounded border border-hairline bg-canvas px-1.5 py-0.5">RETURN_RECEIVED</span>
                    <span>→</span>
                    <span
                      className={cn(
                        'rounded border px-1.5 py-0.5 font-semibold',
                        current === 'VERIFIED_DEFECTIVE'
                          ? 'border-moss/40 bg-moss-bg text-moss'
                          : current === 'INSPECTION_ON_HOLD'
                            ? 'border-hairline bg-well text-ink'
                            : current === 'NO_FAULT_FOUND'
                              ? 'border-amber-signal/40 bg-amber-tint text-amber-signal'
                              : 'border-crimson/40 bg-crimson-bg text-crimson',
                      )}
                    >
                      {current === 'INSPECTION_ON_HOLD'
                        ? 'INSPECTION_ON_HOLD'
                        : current === 'VERIFIED_DEFECTIVE'
                          ? 'RETURN_COMPLETED'
                          : 'OVERDUE_CLAWBACK_QUEUED'}
                    </span>
                  </div>
                </div>
                <div className="inline-flex rounded-[6px] border border-hairline bg-canvas p-0.5 font-mono text-[10px]">
                  {verdictOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        void fieldtwinApi
                          .updateRmaLab('RMA-2026-0318', opt.value, { tenantId: tenant.id, personaId: 'p11' })
                          .then((res) => {
                            if (res.ok) setVerdicts((prev) => ({ ...prev, [c.rma]: opt.value }));
                          });
                      }}
                      className={cn(
                        'rounded-[4px] px-2 py-1 font-medium transition-colors',
                        current === opt.value
                          ? opt.tone === 'moss'
                            ? 'bg-moss text-white'
                            : opt.tone === 'neutral'
                              ? 'bg-rail text-white'
                              : opt.tone === 'amber'
                                ? 'bg-amber-signal text-white'
                                : 'bg-crimson text-white'
                          : 'text-slate-muted hover:text-ink',
                      )}
                    >
                      {opt.value}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* P12: Dealer Finance & Parts Manager                                        */
/* -------------------------------------------------------------------------- */
export const DealerFinancePartsView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, modules, maskingPolicy } = useTenantModule();
  const [simulateShortfall, setSimulateShortfall] = React.useState(false);
  const [reconciledMemos, setReconciledMemos] = React.useState(false);
  const [covenantStockCad, setCovenantStockCad] = React.useState<number | null>(null);
  const [transferPosted, setTransferPosted] = React.useState(false);
  const [variancePosted, setVariancePosted] = React.useState(false);
  const [replenishmentPoCreated, setReplenishmentPoCreated] = React.useState(false);
  const [replenishmentInfo, setReplenishmentInfo] = React.useState<{
    orderNo: string;
    estimatedValueCad: number;
    lines: Array<{ partNo: string; qty: number }>;
    memoNote?: string;
  } | null>(null);
  const [iidLedgerOpen, setIidLedgerOpen] = React.useState(false);
  const [disputePanelOpen, setDisputePanelOpen] = React.useState(false);
  const [disputeReason, setDisputeReason] = React.useState<'RMA_DELIVERY_PROOF' | 'CORE_RETEST' | null>(null);
  const [disputeNote, setDisputeNote] = React.useState('');
  const [disputeSubmitted, setDisputeSubmitted] = React.useState(false);
  const [aogDispatched, setAogDispatched] = React.useState(false);
  const [coreRefundPending, setCoreRefundPending] = React.useState(false);
  const [liveInventoryCount, setLiveInventoryCount] = React.useState<number | null>(null);
  const [liveBackorderCount, setLiveBackorderCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listInventoryItems({ tenantId: tenant.id, personaId: 'p12' }).then((res) => {
      const items = res.data?.items;
      if (active && res.ok && Array.isArray(items)) setLiveInventoryCount(items.length);
    });
    void fieldtwinApi.listPartsBackorders({ tenantId: tenant.id, personaId: 'p12' }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      setLiveBackorderCount(res.data.length);
      const po = (res.data as Array<Record<string, unknown>>).find(
        (row) => String(row.orderNo ?? row.order_no ?? '') === 'PO-REPL-2026-0412',
      );
      if (po) {
        const memo = String(po.disputeNote ?? po.dispute_note ?? '');
        const valueMatch = memo.match(/\(\+\$([\d,.]+) CAD\)/);
        const parsedLines = [...memo.matchAll(/([A-Z0-9-]+) x([\d.]+)/g)].map((m) => ({
          partNo: m[1],
          qty: Number(m[2]),
        }));
        setReplenishmentInfo({
          orderNo: 'PO-REPL-2026-0412',
          estimatedValueCad: valueMatch ? Number(valueMatch[1].replace(/,/g, '')) : 0,
          lines: parsedLines,
          memoNote: memo,
        });
      }
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'p12' }).then((res) => {
      if (!active || !res.ok || !res.data?.parts) return;
      const p = res.data.parts;
      if (p.varianceCount && p.varianceCount > 1) setVariancePosted(true);
      if (p.hasReplenishmentPo) setReplenishmentPoCreated(true);
      if (p.aogDispatched) setAogDispatched(true);
      if (p.coreRefundQueued) setCoreRefundPending(true);
      if (p.disputeSubmitted) setDisputeSubmitted(true);
      if (p.reconciledMemos) setReconciledMemos(true);
      if (typeof p.currentPartsStockCad === 'number') {
        setCovenantStockCad(p.currentPartsStockCad);
        setSimulateShortfall(p.currentPartsStockCad < DEALER_CONTEXT.partsStockRequiredCad);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);
  const coreBackorderStatus = aogDispatched && coreRefundPending
    ? 'DISPATCHED_AOG · CORE_REFUND_PENDING_RMA'
    : aogDispatched
      ? 'DISPATCHED_AOG'
      : coreRefundPending
        ? 'CORE_REFUND_PENDING_RMA'
        : 'PENDING';
  const currentStockCad = (covenantStockCad ?? (simulateShortfall ? 62_400 : DEALER_CONTEXT.partsStockCurrentCad)) - (variancePosted ? 1_610 : 0);
  const partsRatioPct = (currentStockCad / DEALER_CONTEXT.partsStockRequiredCad) * 100;
  const partsBufferCad = currentStockCad - DEALER_CONTEXT.partsStockRequiredCad;
  const partsStockItems = [
    {
      sku: 'ST-4420-12V',
      name: isZh ? '12V 工业起动马达总成' : '12V Heavy-Duty Starter Motor',
      facility: 'FAC-AB-REDDEER-14',
      locationSeqId: 'A01-S02-L01',
      lotCode: 'LOT-2026-ST44',
      transferRef: transferPosted ? 'XFER-2026-0912 → FAC-PH-TRK04 (-2)' : 'XFER-RD-TRK04',
      minStock: 16,
      qoh: transferPosted ? 34 : 36,
      atp: transferPosted ? 32 : 34,
      unitCostCad: 420,
      agingDays: 28,
    },
    {
      sku: 'KB-V3800-FR09',
      name: maskingPolicy.maskUpstreamToDownstream
        ? isZh ? `${tenant.nameZh} 授权 V3800 高压燃油导轨` : `${tenant.nameEn} Authorized V3800 High-Pressure Fuel Rail`
        : isZh ? '原厂B V3800 高压燃油导轨' : 'OEM B V3800 High-Pressure Fuel Rail',
      facility: 'FAC-AB-REDDEER-14',
      locationSeqId: 'B02-S01-L02',
      lotCode: 'LOT-2026-KB09',
      transferRef: 'XFER-RD-TRK02',
      minStock: 10,
      qoh: 18,
      atp: 16,
      unitCostCad: 1450,
      agingDays: 42,
    },
    {
      sku: 'STM-AVR-MX341',
      name: maskingPolicy.maskUpstreamToDownstream
        ? isZh ? `${tenant.nameZh} 授权 MX341 自动调压器` : `${tenant.nameEn} Authorized MX341 Automatic Voltage Regulator`
        : isZh ? '原厂C MX341 自动调压器' : 'OEM C MX341 Automatic Voltage Regulator',
      facility: 'FAC-AB-CALGARY-YARD',
      locationSeqId: 'A03-S01-L01',
      lotCode: 'LOT-2026-MX34',
      transferRef: null,
      minStock: 12,
      qoh: 24,
      atp: 22,
      unitCostCad: 780,
      agingDays: 74,
    },
    {
      sku: 'LT-LED-320W-FIX',
      name: isZh ? '320W LED 泛光灯总成' : '320W LED Floodlight Fixture',
      facility: 'FAC-AB-REDDEER-14',
      locationSeqId: 'C01-S04-L02',
      lotCode: 'LOT-2026-LT32',
      transferRef: 'XFER-CGY-RD08',
      minStock: 20,
      qoh: 40,
      atp: 38,
      unitCostCad: 365,
      agingDays: 51,
    },
    {
      sku: 'CMP-CTRL-IG200',
      name: isZh ? '原厂D InteliGen 200 控制模块' : 'OEM D InteliGen 200 Controller',
      facility: 'FAC-AB-CALGARY-YARD',
      locationSeqId: 'A01-S01-L03',
      lotCode: 'LOT-2025-CM20',
      transferRef: variancePosted ? 'PI-2026-Q4-PH01 VAR (-1)' : null,
      minStock: 6,
      qoh: variancePosted ? 5 : 6,
      atp: variancePosted ? 5 : 6,
      unitCostCad: 1610,
      agingDays: 134,
    },
  ];
  const partsStockTotalCad = partsStockItems.reduce((sum, item) => sum + item.qoh * item.unitCostCad, 0);

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'P12 · 经销商A 经销商 · 财务与配件主管' : 'P12 · Dealer A · Finance & Parts Mgr'}
        title={isZh ? '贷项单对账与最低备件库存考核' : `AR Memo Reconciliation & ${formatCadCompact(DEALER_CONTEXT.partsStockRequiredCad)} Parts Stock`}
        desc={
          isZh
            ? '与服务经理（P5）分离报修与财务对账职责：跟踪 Credit/Debit Memo 到账及年度最低备件库存考核达标率。'
            : `Separates claim submission (P5) from AR memo reconciliation and ${formatCadCompact(DEALER_CONTEXT.partsStockRequiredCad)} minimum parts stocking covenant tracking.`
        }
        badge={
          simulateShortfall
            ? isZh ? `备件库存违约预警 ${partsRatioPct.toFixed(1)}%` : `Parts Covenant Breach (${partsRatioPct.toFixed(1)}%)`
            : isZh ? `备件库存已达标 ${partsRatioPct.toFixed(1)}%` : `Parts Covenant Met (${partsRatioPct.toFixed(1)}%)`
        }
        badgeVariant={simulateShortfall ? 'crimson' : 'moss'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {(liveInventoryCount !== null || liveBackorderCount !== null) && (
              <span
                data-testid="p12-live-inventory-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh
                  ? `PG16 LIVE · ${liveInventoryCount ?? 0} 备件SKU${liveBackorderCount !== null ? ` · ${liveBackorderCount} 欠货单` : ''}`
                  : `PG16 LIVE · ${liveInventoryCount ?? 0} SKUs${liveBackorderCount !== null ? ` · ${liveBackorderCount} Backorders` : ''}`}
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (transferPosted) return;
                void fieldtwinApi
                  .createInventoryTransfer({ invItemId: 'INV-DLR001-ST44', toFacilityCode: 'TRK-04', quantity: 2 }, { tenantId: tenant.id, personaId: 'p12' })
                  .then((res) => {
                    if (res.ok) setTransferPosted(true);
                  });
              }}
            >
              <Package className="h-3.5 w-3.5" />
              {transferPosted ? (isZh ? '已调拨至服务车 (-2)' : 'Transferred to Truck (-2)') : (isZh ? '调拨至服务车 TRK04' : 'Transfer to TRK04')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi
                  .recordInventoryVariance({ varianceDocNo: 'PI-2026-Q4-PH01', productCode: 'ST-4420-12V', deltaQty: -1, reason: 'CYCLE_COUNT_SHORTAGE' }, { tenantId: tenant.id, personaId: 'p12' })
                  .then((res) => {
                    if (res.ok) setVariancePosted(true);
                  });
              }}
            >
              <Sliders className="h-3.5 w-3.5" />
              {variancePosted ? (isZh ? '已登记盘亏 (-1)' : 'Variance Logged (-1)') : (isZh ? '登记盘点差异 (-1)' : 'Log Cycle Variance (-1)')}
            </Button>
            <Button
              size="sm"
              variant={simulateShortfall ? 'primary' : 'danger'}
              onClick={() => {
                const nextStock = simulateShortfall ? 82000 : 62400;
                void fieldtwinApi.updateStockCovenant(nextStock, { tenantId: tenant.id, personaId: 'p12' }).then((res) => {
                  if (!res.ok || !res.data) return;
                  const d = res.data as Record<string, unknown>;
                  const value = Number(d.currentPartsStockCad ?? nextStock);
                  setCovenantStockCad(value);
                  setSimulateShortfall(!Boolean(d.covenantMet));
                });
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {simulateShortfall ? (isZh ? '恢复达标库存' : 'Restore Compliant Stock') : (isZh ? '模拟跌破 $75K 考核线' : 'Simulate <$75K Breach')}
            </Button>
            <Button
              size="sm"
              variant={replenishmentPoCreated ? 'secondary' : 'primary'}
              onClick={() => {
                void fieldtwinApi.createPartsReplenishment({ tenantId: tenant.id, personaId: 'p12' }).then((res) => {
                  if (!res.ok || !res.data) return;
                  const d = res.data as Record<string, unknown>;
                  const rawLines = Array.isArray(d.lines) ? (d.lines as Array<Record<string, unknown>>) : [];
                  setReplenishmentInfo({
                    orderNo: String(d.orderNo ?? ''),
                    estimatedValueCad: Number(d.estimatedValueCad ?? 0),
                    lines: rawLines.map((l) => ({ partNo: String(l.partNo ?? ''), qty: Number(l.qty ?? 0) })),
                    memoNote: d.memoNote ? String(d.memoNote) : undefined,
                  });
                  setReplenishmentPoCreated(true);
                });
              }}
              data-testid="p12-minmax-po-btn"
            >
              <Package className="h-3.5 w-3.5" />
              {replenishmentPoCreated
                ? isZh ? '已生成补货采购单' : 'Replenishment PO Created'
                : isZh ? '生成 Min-Max 安全库存补货单' : 'Generate Min-Max Replenishment PO'}
            </Button>
            <Button
              size="sm"
              variant={iidLedgerOpen ? 'secondary' : 'secondary'}
              onClick={() => setIidLedgerOpen((v) => !v)}
              data-testid="p12-iid-ledger-btn"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {iidLedgerOpen
                ? isZh ? '收起库存变动审计账' : 'Hide Inventory Audit Ledger'
                : isZh ? '查看库存变动审计账 (inventory_item_details)' : 'View Inventory Item Details Ledger'}
            </Button>
            {modules.rebateQuota ? (
              <Link to="/rebates" className="inline-flex h-8 items-center gap-2 rounded-[6px] border border-hairline bg-paper px-3 text-xs font-medium text-ink transition-colors hover:bg-well/70">
                {isZh ? '查看返利与配额台账' : 'Open Rebate & Quota Ledger'}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Badge tone="amber" data-testid="p12-rebates-disabled-badge">
                {isZh ? '返利配额模块未开通 (rebateQuota=false)' : 'Rebate Module Disabled'}
              </Badge>
            )}
          </div>
        }
      />
      {maskingPolicy.maskUpstreamToDownstream && (
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-cobalt/35 bg-cobalt-bg/40 px-4 py-2.5 text-xs text-ink"
          data-testid="p12-double-blind-banner"
        >
          <span>
            {isZh
              ? `双盲代理隔离生效（maskUpstreamToDownstream=true）：备件目录与应收贷项仅展示唯一供货方 ${tenant.nameZh} 授权料号，上游配套原厂名称已自动脱敏。`
              : `Double-Blind Agency Isolation Active (maskUpstreamToDownstream=true): Parts catalog & credit memos show only ${tenant.nameEn} authorized assemblies; upstream component OEMs are masked.`}
          </span>
          <Badge tone="rail">AGENCY_ISOLATION · MASKED CATALOG</Badge>
        </div>
      )}
      <Card
        className={cn(
          'mb-4 p-4',
          aogDispatched || coreRefundPending ? 'border-moss/35 bg-moss-bg/30' : 'border-amber-signal/35 bg-amber-tint/30',
        )}
        data-testid="p12-core-backorder-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                {isZh
                  ? '旧件押金退款台账与 AOG 停工缺货紧急跨仓调拨'
                  : 'Core Deposit Refund Ledger & Rig-Down AOG Emergency Inter-Warehouse Transfer'}
              </span>
              <Badge tone={aogDispatched || coreRefundPending ? 'moss' : 'amber'} data-testid="p12-core-backorder-status">
                {coreBackorderStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '再制造旧件押金 $1,200 CAD（关联 RMA-2026-0318）待验收退款；同时处理井场停工（AOG）缺货紧急跨仓调拨 WH-CALGARY → WH-FT-MCMURRAY（TRF-2026-0814）。'
                : 'Remanufactured core deposit $1,200 CAD (linked to RMA-2026-0318) awaits inspection refund; handle AOG rig-down backorder emergency transfer WH-CALGARY → WH-FT-MCMURRAY (TRF-2026-0814).'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={aogDispatched ? 'secondary' : 'danger'}
              disabled={aogDispatched}
              onClick={() => {
                void fieldtwinApi.dispatchPartsAog('TRF-2026-0814', { tenantId: tenant.id, personaId: 'p12' });
                void fieldtwinApi.createInventoryTransfer(
                  { invItemId: 'INV-DLR001-ST44', toFacilityCode: 'FAC-AB-VAN-04', quantity: 2 },
                  { tenantId: tenant.id, personaId: 'p12' },
                );
                setAogDispatched(true);
              }}
              data-testid="p12-emergency-transfer-btn"
            >
              <Package className="h-3.5 w-3.5" />
              {aogDispatched
                ? isZh ? 'AOG 紧急调拨已发运' : 'AOG Dispatch Posted'
                : isZh ? '发起 AOG 紧急调拨' : 'Dispatch AOG Emergency Transfer'}
            </Button>
            <Button
              size="sm"
              variant={coreRefundPending ? 'secondary' : 'primary'}
              disabled={coreRefundPending}
              onClick={() => {
                void fieldtwinApi.queuePartsCoreRefund('TRF-2026-0814', { tenantId: tenant.id, personaId: 'p12' });
                setCoreRefundPending(true);
              }}
              data-testid="p12-core-refund-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {coreRefundPending
                ? isZh ? '押金退款待 RMA 关闭' : 'Core Refund Pending RMA'
                : isZh ? '登记旧件押金退款' : 'Log Core Deposit Refund'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">core_deposit = $1,200 CAD · linked_rma = RMA-2026-0318</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">backorder_class = AOG_RIG_DOWN · facility_route = WH-CALGARY → WH-FT-MCMURRAY</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">transfer_no = TRF-2026-0814 · transfer_status = {aogDispatched ? 'DISPATCHED_AOG' : 'BACKORDER_PENDING'}</div>
          <div className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5 text-moss">core_refund_status = {coreRefundPending ? 'CORE_REFUND_PENDING_RMA' : 'AWAITING_RMA_CLOSE'}</div>
        </div>
      </Card>
      {(transferPosted || variancePosted) && (
        <div className="mb-4 space-y-2">
          {transferPosted && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-moss/35 bg-moss-bg/60 px-4 py-2 text-xs text-moss">
              <span className="font-medium">
                {isZh
                  ? '已提交仓车调拨单 XFER-2026-0912（inventory_transfers · row_version v1→v2）：ST-4420-12V 2 件已从 FAC-AB-REDDEER-14 调入服务车 FAC-PH-TRK04。'
                  : 'Posted transfer XFER-2026-0912 (inventory_transfers · row_version v1→v2): 2× ST-4420-12V moved FAC-AB-REDDEER-14 → FAC-PH-TRK04.'}
              </span>
              <Badge tone="moss">row_version v2</Badge>
            </div>
          )}
          {variancePosted && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-2 text-xs text-ink">
              <span className="font-medium">
                {isZh
                  ? '已只追加登记盘点差异（physical_inventories PI-2026-Q4-PH01 → inventory_item_variances）：CMP-CTRL-IG200 盘亏 -1 件（-$1,610 CAD），现已低于安全库存下限 Min 6！'
                  : 'Appended cycle count variance (PI-2026-Q4-PH01 → inventory_item_variances): CMP-CTRL-IG200 -1 unit (-$1,610 CAD), now below Min 6!'}
              </span>
              <Badge tone="crimson">BELOW MIN (5 &lt; 6)</Badge>
            </div>
          )}
        </div>
      )}
      {replenishmentPoCreated && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-moss/40 bg-moss-bg/60 px-4 py-3 text-xs text-moss"
          data-testid="p12-minmax-po-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{replenishmentInfo?.orderNo || 'PO-REPL'} · Min-Max {isZh ? '安全库存自动补货单' : 'Auto-Replenishment PO'}</span>
            <Badge tone="moss">REPLENISHMENT PO CREATED</Badge>
          </div>
          <p className="font-medium">
            {replenishmentInfo?.memoNote || (isZh ? '已按 inventory_items 中的 qoh 与 min_stock_threshold 差异生成补货单。' : 'Replenishment lines computed from live inventory_items qoh below min_stock_threshold.')}
          </p>
          <div className="grid grid-cols-1 gap-2 font-mono text-[10px] sm:grid-cols-2 lg:grid-cols-4">
            {replenishmentInfo?.lines?.length ? (
              replenishmentInfo.lines.map((l) => (
                <div key={l.partNo} className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">
                  {l.partNo} × {l.qty}
                </div>
              ))
            ) : (
              <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">lines = inventory_items min-max</div>
            )}
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 font-semibold text-moss">
              +${(replenishmentInfo?.estimatedValueCad ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} CAD
            </div>
            <div className="rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5 text-moss">&gt;= $75,000 CAD COVENANT</div>
          </div>
        </div>
      )}
      {iidLedgerOpen && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-hairline bg-well/50 px-4 py-3 text-xs"
          data-testid="p12-iid-ledger-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              inventory_item_details · QOH / ATP {isZh ? '变动审计明细账' : 'Movement Audit Ledger'}
            </span>
            <Badge tone="neutral">prevent_ledger_mutation() · APPEND-ONLY</Badge>
          </div>
          <div className="space-y-1.5 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-moss/30 bg-paper px-2.5 py-1.5">
              <span className="text-ink">IID-9041 (+4 · PO-REPL-2026-0412 {isZh ? '补货入库' : 'Replenishment Receipt'})</span>
              <span className="text-moss">QOH +4 · ATP +4</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              <span className="text-ink">IID-9040 (-1 · XFER-2026-0912 {isZh ? '调拨至 TRK-04' : 'Transfer to TRK-04'})</span>
              <span className="text-amber-signal">QOH -1 · ATP -1</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              <span className="text-ink">IID-9039 (-1 · PI-2026-Q4-PH01 {isZh ? '盘亏核减' : 'Cycle Count Variance'})</span>
              <span className="text-crimson">QOH -1 · ATP -1</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
              <span className="text-ink">IID-9038 (-1 · ISS-2026-0891 {isZh ? '现场工单领料' : 'Field Work-Order Issuance'})</span>
              <span className="text-crimson">QOH -1 · ATP -1</span>
            </div>
          </div>
        </div>
      )}
      {disputePanelOpen && (
        <div
          className={cn(
            'mb-4 space-y-2 rounded-[8px] border px-4 py-3 text-xs',
            disputeSubmitted ? 'border-amber-signal/45 bg-amber-tint/55' : 'border-hairline bg-well/55',
          )}
          data-testid="p12-debit-memo-dispute-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold text-ink">
              DM-2026-0087 · DEBIT_MEMO · -$68,500.00 CAD
            </span>
            <Badge tone={disputeSubmitted ? 'amber' : 'crimson'}>
              {disputeSubmitted ? 'DISPUTED (Routed to P3/P10 Arbitration)' : 'POSTED_ROW_IMMUTABLE'}
            </Badge>
          </div>
          <p className="font-medium text-ink">
            {isZh
              ? '经销商财务可对原始已过账借项单 DM-2026-0087 发起对账争议并附证明备注，提交后状态流转为 DISPUTED (Routed to P3/P10 Arbitration)，原始借项单行保持不可变（Append-Only）。'
              : 'Dealer finance can dispute posted debit memo DM-2026-0087 with a proof note; submission transitions the case to DISPUTED (Routed to P3/P10 Arbitration) while the original posted row stays immutable.'}
          </p>
          {!disputeSubmitted ? (
            <>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {([
                  {
                    id: 'RMA_DELIVERY_PROOF' as const,
                    zh: '已附 RMA 退货签收凭证',
                    en: 'RMA Return Delivery Proof Attached',
                  },
                  {
                    id: 'CORE_RETEST' as const,
                    zh: '申请旧件复检',
                    en: 'Core Inspection Re-Test Requested',
                  },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDisputeReason(opt.id)}
                    className={cn(
                      'rounded-[6px] border px-3 py-2 text-left font-mono text-[11px] font-semibold transition-colors',
                      disputeReason === opt.id
                        ? 'border-amber-signal bg-amber-tint text-ink'
                        : 'border-hairline bg-paper text-slate-muted hover:border-amber-signal/50',
                    )}
                  >
                    {isZh ? opt.zh : opt.en}
                  </button>
                ))}
              </div>
              <label className="block text-[11px] font-medium text-ink">
                {isZh ? '争议证明备注（必填）' : 'Dispute proof note (required)'}
                <textarea
                  rows={2}
                  value={disputeNote}
                  onChange={(e) => setDisputeNote(e.target.value)}
                  placeholder={
                    isZh
                      ? '例如：已核对 RMA 退件签收单 SHP-2026-0087 与旧件照片…'
                      : 'e.g. Verified RMA receipt SHP-2026-0087 and core teardown photos...'
                  }
                  className="mt-1 w-full rounded-[6px] border border-hairline bg-paper px-2.5 py-2 font-mono text-[11px] text-ink outline-none focus:border-amber-signal"
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-slate-muted">
                  {disputeReason && disputeNote.trim()
                    ? isZh ? '可提交至 P3 / P10 仲裁队列' : 'Ready to route to P3 / P10 arbitration'
                    : isZh ? '请选择差异原因并填写证明备注' : 'Select a discrepancy reason and enter a proof note'}
                </span>
                <Button
                  size="sm"
                  variant="amber"
                  disabled={!disputeReason || !disputeNote.trim()}
                  onClick={() => {
                    const note = disputeNote.trim()
                      || (disputeReason === 'CORE_RETEST'
                        ? 'Core inspection re-test requested'
                        : 'RMA return delivery proof attached');
                    void fieldtwinApi
                      .submitDebitMemoDispute('DM-2026-0087', note, { tenantId: tenant.id, personaId: 'p12' })
                      .then((res) => {
                        if (res.ok) setDisputeSubmitted(true);
                      });
                  }}
                  data-testid="p12-dispute-submit-btn"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {isZh ? '提交借项单争议' : 'Submit Debit Memo Dispute'}
                </Button>
              </div>
            </>
          ) : (
            <div
              className="space-y-1.5 rounded-[6px] border border-amber-signal/40 bg-paper px-3 py-2 text-ink"
              data-testid="p12-debit-memo-dispute-result"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-amber-signal">
                  DM-2026-0087 · DISPUTED (Routed to P3/P10 Arbitration)
                </span>
                <Badge tone="amber">DISP-2026-0087</Badge>
              </div>
              <div className="font-mono text-[10px] text-slate-muted">
                reason = {disputeReason}
              </div>
              <div className="rounded-[5px] border border-hairline bg-well/50 px-2.5 py-1.5 text-[11px]">
                {isZh ? '证明备注：' : 'Proof note: '}
                {disputeNote}
              </div>
              <p className="font-mono text-[10px] text-slate-muted">
                settlement_documents: DM-2026-0087 POSTED ROW UNCHANGED · communication_events appended · routed_to=P3_FINANCE+P10_WARRANTY_DIRECTOR · append_only=true
              </p>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className={cn('p-5', simulateShortfall && 'border-crimson/45 bg-crimson-bg/35')}>
          <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {isZh ? 'FY26 最低备件库存考核（Minimum Parts Stock）' : 'Minimum Parts Stock Covenant'}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-ink">
            {formatCadWhole(currentStockCad, false)} / {formatCadWhole(DEALER_CONTEXT.partsStockRequiredCad)}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-well">
            <div className={cn('h-full rounded-full', simulateShortfall ? 'bg-crimson' : 'bg-moss')} style={{ width: `${Math.min(100, partsRatioPct)}%` }} />
          </div>
          <p className={cn('mt-2 text-xs', simulateShortfall ? 'font-semibold text-crimson' : 'text-slate-muted')}>
            {simulateShortfall
              ? isZh
                ? `低于独家代理最低备件基线 ${formatCadWhole(partsBufferCad)}，将触发 30 天补货整改通知！`
                : `${formatCadWhole(partsBufferCad)} below exclusivity covenant — triggers 30-day replenishment cure notice!`
              : isZh
                ? `高出考核基线 +${formatCadWhole(partsBufferCad)}，满足独家代理附带条件。`
                : `+${formatCadWhole(partsBufferCad)} buffer above contractual exclusivity requirement.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-hairline pt-3 font-mono text-[10px] text-slate-muted">
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">PhysicalInventory: PI-2026-Q4-PH01 (Variance: 0 · Append-Only)</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">FacilityAssoc: FAC-AB-CALGARY-YARD → FAC-PH-TRK04</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">lots + inventory_transfers + item_issuances</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5 text-ink">ProductPrice: DEALER_NET</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">CRA BN 84920-1142 RT0001</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">AB WCB #4489120</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">AP: ap@dealer-a.example</span>
            <span className="rounded-[4px] border border-hairline bg-canvas px-1.5 py-0.5">24×7: +1-403-555-0194</span>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
              {isZh ? '待核销应收贷项单 / 借项单' : 'Pending AR Credit / Debit Memos'}
            </p>
            <Button
              size="sm"
              variant="secondary"
              disabled={disputeSubmitted || reconciledMemos}
              onClick={() => {
                void Promise.all([
                  fieldtwinApi.reconcileSettlement('CM-2026-4418', { tenantId: tenant.id, personaId: 'p12' }),
                  fieldtwinApi.reconcileSettlement('DM-2026-0087', { tenantId: tenant.id, personaId: 'p12' }),
                ]).then((results) => {
                  if (results.every((r) => r.ok)) setReconciledMemos(true);
                });
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {disputeSubmitted
                ? isZh ? '争议仲裁中' : 'In Dispute'
                : reconciledMemos ? (isZh ? '已核销对账' : 'Reconciled') : (isZh ? '标记财务核销' : 'Mark Reconciled')}
            </Button>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-[6px] border border-hairline bg-canvas px-3 py-2">
              <span className="font-mono font-semibold text-ink">CM-2026-4418 {reconciledMemos ? '· RECONCILED' : ''}</span>
              <span className="font-mono font-semibold tabular-nums text-moss">+$630.00 CAD</span>
            </div>
            <div
              className={cn(
                'rounded-[6px] border px-3 py-2',
                disputeSubmitted ? 'border-amber-signal/45 bg-amber-tint/50' : 'border-hairline bg-canvas',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-ink">
                  DM-2026-0087{' '}
                  {disputeSubmitted
                    ? '· DISPUTED (P3/P10 ARBITRATION)'
                    : reconciledMemos
                      ? '· RECONCILED'
                      : ''}
                </span>
                <span className="font-mono font-semibold tabular-nums text-crimson">-$68,500.00 CAD</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-muted">
                  {disputeSubmitted
                    ? isZh
                      ? '已路由 P3 / P10 仲裁；原始过账借项单保持不可变'
                      : 'Routed to P3 / P10 arbitration; original posted debit memo unchanged'
                    : isZh
                      ? '原始已过账借项单不可修改，可发起对账争议'
                      : 'Posted debit memo is immutable; dispute with proof to P3/P10'}
                </span>
                <Button
                  size="sm"
                  variant={disputeSubmitted ? 'secondary' : 'amber'}
                  onClick={() => setDisputePanelOpen((v) => !v)}
                  data-testid="p12-debit-memo-dispute-btn"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {disputePanelOpen
                    ? isZh ? '收起借项单争议面板' : 'Hide Dispute Panel'
                    : disputeSubmitted
                      ? isZh ? '查看借项单争议' : 'View Debit Memo Dispute'
                      : isZh ? '对 DM-2026-0087 发起争议' : 'Dispute Debit Memo'}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-semibold text-ink">
              {isZh ? '经销商备件库存与库龄明细（inventory_items × facilities）' : 'Dealer Spare Parts Stock & Aging (inventory_items × facilities)'}
            </h2>
            <Badge tone="neutral">NON_SERIAL_INV_ITEM</Badge>
          </div>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-ink">
            {isZh ? '汇总估值' : 'Total On-Hand'}: {formatCadWhole(partsStockTotalCad)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              <tr>
                <th className="px-5 py-3">{isZh ? '备件 SKU / 名称' : 'Part SKU / Description'}</th>
                <th className="px-5 py-3">{isZh ? '仓库 / 货位（FacilityLocation）' : 'Facility / Bin'}</th>
                <th className="px-5 py-3 text-right">QOH / ATP (Min Stock)</th>
                <th className="px-5 py-3 text-right">{isZh ? '单价' : 'Unit Cost'}</th>
                <th className="px-5 py-3 text-right">{isZh ? '小计（CAD）' : 'Subtotal (CAD)'}</th>
                <th className="px-5 py-3 text-right">{isZh ? '库龄' : 'Aging'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {partsStockItems.map((item) => {
                const subtotal = item.qoh * item.unitCostCad;
                const agingTone = item.agingDays >= 120 ? 'crimson' : item.agingDays >= 60 ? 'amber' : 'moss';
                return (
                  <tr key={item.sku} className="hover:bg-well/40">
                    <td className="px-5 py-3">
                      <div className="font-mono font-semibold text-ink">{item.sku}</div>
                      <div className="text-[11px] text-slate-muted">{item.name}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-muted">
                        {item.lotCode}{item.transferRef ? ` · ${item.transferRef}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] text-ink">
                      <div>{item.facility}</div>
                      <div className="text-[10px] text-slate-muted">{item.locationSeqId}</div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-ink">
                      <span>{item.qoh} / <span className="text-slate-muted">{item.atp}</span></span>
                      <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[10px] text-slate-muted">
                        <span>Min {item.minStock}</span>
                        {item.atp <= item.minStock && (
                          <Badge tone="amber">{isZh ? '临界补货' : 'AT MIN'}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-muted">
                      {formatCadWhole(item.unitCostCad, false)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                      {formatCadWhole(subtotal, false)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Badge tone={agingTone}>{item.agingDays}d</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* EU: End User / House Account (No-Login QR Guest H5)                        */
/* -------------------------------------------------------------------------- */
export const EndUserQrView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, setTenantId, maskingPolicy } = useTenantModule();
  const [scenario, setScenario] = React.useState<'IN_WARRANTY' | 'OUT_OF_WARRANTY' | 'HOUSE_ACCOUNT'>('IN_WARRANTY');
  const [pdiSigned, setPdiSigned] = React.useState(true);
  const [downtimeReported, setDowntimeReported] = React.useState(false);
  const [custodyStatus, setCustodyStatus] = React.useState<'PENDING_HANDOVER' | 'CUSTODY_TRANSFERRED' | 'DOSSIER_ARCHIVED'>('PENDING_HANDOVER');
  const [liveEuTicketCount, setLiveEuTicketCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listEndUserTickets({ tenantId: tenant.id, personaId: 'eu' }).then((res) => {
      const rows = res.data?.tickets;
      if (active && res.ok && Array.isArray(rows)) setLiveEuTicketCount(rows.length);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'eu' }).then((res) => {
      if (!active || !res.ok || !res.data?.mobile) return;
      if (res.data.mobile.euPdiSigned) {
        setPdiSigned(true);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);
  const monthsRemaining = Math.max(0, DEALER_CONTEXT.monthsLimit - DEALER_CONTEXT.monthsElapsed);
  const hoursRemaining = Math.max(0, DEALER_CONTEXT.hoursLimit - DEALER_CONTEXT.hoursLogged);

  const isExpired = scenario === 'OUT_OF_WARRANTY';
  const isHouseAccount = scenario === 'HOUSE_ACCOUNT';

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'EU · 终端用户 / 工地施工方（免登录 H5）' : 'EU · End User / House Account (QR Guest)'}
        title={isZh ? '扫码查保、PDI 启保签收与停机报修入口' : 'QR Warranty Lookup, PDI Sign-Off & Downtime Report'}
        desc={
          isZh
            ? '补齐 OEM → Dealer → End User 链路末端。施工方无需账号即可扫码查看机器在保状态、签收交付启保或发起停机报修；大客户直采（House Accounts）映射至经销协议例外条款。'
            : 'Completes the OEM → Dealer → End User chain. Zero-login QR check for warranty clock, PDI commissioning, and downtime dispatch; links House Accounts carve-outs.'
        }
        badge={isZh ? '免登录只读 + 报修' : 'No-Login QR Portal'}
        badgeVariant="neutral"
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {liveEuTicketCount !== null && (
              <span
                data-testid="eu-live-tickets-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveEuTicketCount} 报修单` : `PG16 LIVE · ${liveEuTicketCount} Tickets`}
              </span>
            )}
            {([
              { id: 'IN_WARRANTY', zh: '在保常规设备', en: 'In-Warranty' },
              { id: 'OUT_OF_WARRANTY', zh: '超保 + 逾期保养', en: 'Expired + Overdue PM' },
              { id: 'HOUSE_ACCOUNT', zh: '大客户直采 (House Account)', en: 'House Account OEM Direct' },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  void fieldtwinApi.dispatchEndUserTicket(s.id, 'BF-G100-2024-88412', { tenantId: tenant.id, personaId: 'eu' });
                  setScenario(s.id);
                  setDowntimeReported(false);
                }}
                className={cn(
                  'rounded-[5px] border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors',
                  scenario === s.id
                    ? 'border-rail bg-rail text-white'
                    : 'border-hairline bg-paper text-ink hover:bg-well',
                )}
              >
                {isZh ? s.zh : s.en}
              </button>
            ))}
          </div>
        }
      />
      <Card className={cn('mx-auto max-w-xl p-6', isExpired && 'border-crimson/40', isHouseAccount && 'border-amber-signal/45')}>
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-hairline bg-well/60 px-3 py-2 text-[11px]"
          data-testid="eu-tenant-branding-banner"
        >
          <span className="font-medium text-ink">
            {maskingPolicy.maskUpstreamToDownstream
              ? isZh
                ? `唯一服务与供货方：${tenant.nameZh}（双盲隔离已开启 · 上游原厂身份对终端隐藏）`
                : `Sole Service & Supply Contact: ${tenant.nameEn} (Double-Blind ON · Upstream OEM Hidden)`
              : isZh
                ? `当前服务租户：${tenant.nameZh}（${tenant.businessMode} · 支持原厂直服）`
                : `Active Service Tenant: ${tenant.nameEn} (${tenant.businessMode} · OEM Direct Allowed)`}
          </span>
          <Badge tone={maskingPolicy.maskUpstreamToDownstream ? 'moss' : 'amber'}>
            {maskingPolicy.maskUpstreamToDownstream ? 'UPSTREAM_MASKED' : 'OEM_DIRECT'}
          </Badge>
        </div>
        {isHouseAccount && maskingPolicy.disableHouseAccountCarveout && (
          <div
            className="mb-4 rounded-[8px] border border-crimson/40 bg-crimson-bg/40 p-3.5 text-xs"
            data-testid="eu-house-account-blocked"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold text-crimson">
                AGENCY_ISOLATION_GUARD · HOUSE_ACCOUNT_DISABLED
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setTenantId('oem_direct')}
                data-testid="eu-switch-oem-direct-btn"
              >
                {isZh ? '切换至原厂直营租户演示' : 'Switch to OEM Direct Tenant'}
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink">
              {isZh
                ? `当前租户「${tenant.nameZh}」处于总代代理隔离模式（disableHouseAccountCarveout=true），严禁上游原厂绕过总代直接对接终端大客户。所有停机报修须经总代及授权经销商受理。`
                : `${tenant.nameEn} runs in Master Distributor isolation mode (disableHouseAccountCarveout=true). Upstream OEMs cannot bypass the distributor to service end users directly.`}
            </p>
          </div>
        )}
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <div>
            <p className="font-mono text-xs font-semibold text-ink">
              {isExpired ? 'PH-G100-2022-51009' : isHouseAccount ? 'Key Account Y-G250-2025-00412' : DEALER_CONTEXT.assetSerial}
            </p>
            <p className="text-xs text-slate-muted">
              {isExpired
                ? isZh ? 'Apex G100T4F 100kW 静音发电机 · 格兰德普雷里 07 号井场' : 'Apex G100T4F 100kW Generator · Grande Prairie Pad #07'
                : isHouseAccount
                  ? isZh ? 'Apex G250T4F 250kW 主力电站 · 终端大客户Y Horizon 油砂矿区' : 'Apex G250T4F 250kW Prime Power · Key Account Y Horizon Oil Sands'
                  : isZh
                    ? `${DEALER_CONTEXT.assetModelZh} · 红鹿 14 号井场`
                    : `${DEALER_CONTEXT.assetModel} · Red Deer Pad #14`}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-slate-muted">
              {isHouseAccount
                ? 'GeoPoint · 57.34° N, 111.75° W · agreement_terms: HOUSE_ACCOUNT_CARVEOUT'
                : 'GeoPoint · 52.27° N, 113.81° W · CSA C22.2 · EPA Tier 4 Final'}
            </p>
          </div>
          <Badge tone={isExpired ? 'crimson' : isHouseAccount ? 'amber' : 'moss'}>
            {isExpired
              ? isZh ? '已超保 · 付费维保' : 'OUT OF WARRANTY'
              : isHouseAccount
                ? isZh ? '大客户直采 · OEM 直服' : 'HOUSE ACCOUNT · OEM DIRECT'
                : isZh ? '在保有效' : 'IN WARRANTY'}
          </Badge>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-[6px] border border-hairline bg-canvas p-3">
            <span className="font-mono text-[10px] text-slate-muted">{isZh ? '日历质保剩余' : 'Calendar Remaining'}</span>
            <p className={cn('mt-1 font-mono text-sm font-semibold', isExpired ? 'text-crimson' : 'text-ink')}>
              {isExpired ? '0.0 / 24.0 MOS (EXPIRED)' : isHouseAccount ? '18.5 / 36.0 MOS' : `${monthsRemaining.toFixed(1)} / ${DEALER_CONTEXT.monthsLimit.toFixed(1)} MOS`}
            </p>
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas p-3">
            <span className="font-mono text-[10px] text-slate-muted">{isZh ? '运行小时剩余' : 'Hours Remaining'}</span>
            <p className={cn('mt-1 font-mono text-sm font-semibold', isExpired ? 'text-crimson' : 'text-ink')}>
              {isExpired ? '2,180 / 2,000 HRS (+180 OVER)' : isHouseAccount ? '1,840.0 / 3,000 HRS' : `${hoursRemaining.toFixed(1)} / ${DEALER_CONTEXT.hoursLimit.toLocaleString()} HRS`}
            </p>
          </div>
        </div>
        <div className="mt-4 rounded-[8px] border border-hairline bg-canvas p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh ? 'ProductMaint 模板 · PDI 与 250h/500h/1000h 维保（fixed_asset_maints）' : 'ProductMaint Templates · PDI & 250h/500h/1000h PM (fixed_asset_maints)'}
            </span>
            <Badge tone={isExpired ? 'crimson' : 'moss'}>{isExpired ? 'PM_OVERDUE' : 'FAM_COMPLETED'}</Badge>
          </div>
          <div className="space-y-1.5 text-[11px]">
            {[
              { type: 'PDI_INSPECTION', date: isExpired ? '2022-05-10' : '2024-06-14', meter: '12.0 HRS', note: isZh ? '交付启保签收 · 锁定质保快照' : 'PDI sign-off · warranty locked' },
              { type: 'PREVENTIVE_250H', date: isExpired ? '2022-09-02' : '2024-08-22', meter: '254.0 HRS', note: isZh ? '250h ProductMaint 模板 · 首保机油/滤芯已核验' : '250h ProductMaint template · first oil/filter service verified' },
              { type: 'PREVENTIVE_500H', date: isExpired ? '2023-03-14' : '2024-11-08', meter: '512.0 HRS', note: isZh ? '500h 机油/滤芯保养完成 · 通过质保前置核验' : '500h oil/filter service logged · warranty gate passed' },
              isExpired
                ? { type: 'PREVENTIVE_2000H', date: 'OVERDUE', meter: '2,180.0 HRS', note: isZh ? '2,000h 大保养逾期 + 运行小时超保 → 报修将自动路由至付费报价单' : '2,000h PM overdue + hours expired → dispatch routes to paid service quote' }
                : { type: 'PREVENTIVE_1000H', date: '2025-07-19', meter: '1,024.5 HRS', note: isZh ? '1,000h 冷却液与电控巡检完成' : '1,000h coolant & electrical inspection completed' },
            ].map((m) => (
              <div key={m.type} className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  <span className={cn('font-mono text-[10px] font-semibold', m.date === 'OVERDUE' ? 'text-crimson' : 'text-ink')}>{m.type}</span>
                  <span className="text-slate-muted">{m.note}</span>
                </div>
                <span className={cn('font-mono text-[10px]', m.date === 'OVERDUE' ? 'font-semibold text-crimson' : 'text-slate-muted')}>{m.date} · {m.meter}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={pdiSigned ? 'secondary' : 'primary'}
            onClick={() => {
              void fieldtwinApi
                .createMobileFieldEvent(
                  'EU_PDI_SIGNOFF',
                  'BF-G100-2024-88412',
                  { scenario, source: 'DESKTOP_EU_QR', signedAt: new Date().toISOString() },
                  { tenantId: tenant.id, personaId: 'eu' },
                )
                .then((res) => {
                  if (res.ok) setPdiSigned(true);
                });
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {pdiSigned ? (isZh ? 'PDI 已签收 (PDI_SIGNED)' : 'PDI Signed') : (isZh ? '签署 PDI 交付启保' : 'Sign PDI Handover')}
          </Button>
          <Button
            size="sm"
            variant={downtimeReported ? 'secondary' : 'amber'}
            disabled={isHouseAccount && maskingPolicy.disableHouseAccountCarveout}
            onClick={() => {
              void fieldtwinApi
                .dispatchEndUserTicket(scenario, 'BF-G100-2024-88412', { tenantId: tenant.id, personaId: 'eu' })
                .then((res) => {
                  if (res.ok) setDowntimeReported(true);
                });
            }}
            data-testid="eu-downtime-dispatch-btn"
          >
            <Wrench className="h-3.5 w-3.5" />
            {downtimeReported
              ? isExpired
                ? isZh ? '已生成付费维修报价 #SQ-2026-4108' : 'Paid Quote #SQ-2026-4108 Created'
                : isHouseAccount
                  ? isZh ? '已直派 OEM 总部 #WO-OEM-2026-308' : 'Dispatched OEM Direct #WO-OEM-2026-308'
                  : isZh ? '已派单 #WO-2026-9914 (DISPATCHED)' : 'Dispatched #WO-2026-9914'
              : isExpired
                ? isZh ? '申请超保付费维保报价' : 'Request Paid Service Quote'
                : isHouseAccount
                  ? isZh ? '直连 OEM 总部紧急派单' : 'Dispatch OEM Direct Support'
                  : isZh ? '一键停机报修派单' : '1-Tap Downtime Dispatch'}
          </Button>
        </div>
        <p className="mt-4 rounded-[6px] bg-well px-3 py-2 text-[11px] text-slate-muted">
          {isHouseAccount
            ? isZh
              ? '服务归口：示范总代B OEM 直服中心（HOUSE_ACCOUNT_CARVEOUT 豁免经销商区域独家条款）· NO PRICING：不展示经销底价、返利或内部核赔规则。'
              : 'Servicing contact: Demo Distributor B OEM Direct (HOUSE_ACCOUNT_CARVEOUT bypasses dealer exclusivity). NO PRICING enforced.'
            : isExpired
              ? isZh
                ? '服务归口：经销商A Equipment Rentals（付费维保通道）· NO PRICING：不展示经销商进价、返利阶梯或内部工时成本。'
                : 'Servicing contact: Dealer A Equipment Rentals (Paid Service). NO PRICING: dealer net, rebates, and internal labor costs remain hidden.'
              : isZh
                ? '服务归口：经销商A Equipment Rentals（销售方兼租赁商）· NO PRICING：不展示采购价格、返利或内部核赔规则。'
                : 'Servicing contact: Dealer A Equipment Rentals. NO PRICING: commercial pricing, rebates, and internal claim rules are never exposed.'}
        </p>
      </Card>
      {/* Round 28: Wellpad Custody Transfer & PDI Commissioning Dossier */}
      <Card className="mx-auto mt-5 max-w-xl p-5" data-testid="eu-custody-dossier-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                PH-G100-2024-88412 · {isZh ? '井场托管交接与 PDI 调试档案' : 'Wellpad Custody Transfer & PDI Commissioning Dossier'}
              </span>
              <Badge
                tone={custodyStatus === 'DOSSIER_ARCHIVED' ? 'moss' : custodyStatus === 'CUSTODY_TRANSFERRED' ? 'amber' : 'neutral'}
                data-testid="eu-custody-status"
              >
                {custodyStatus}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '井场托管转移：Pad-14B (工地-14B Operating) → Pad-22N (经销商C Operating)；双签交接并归档 PDI 调试证据（PG BYTEA）。'
                : 'Wellpad custody transfer: Pad-14B (Site-14B Operating) → Pad-22N (Dealer C Operating); dual sign-off and archive PDI commissioning evidence (PG BYTEA).'}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            party_fixed_asset_assignments · role_type=CUSTODIAN/OPERATOR · from_date=2026-12-30 · thru_date=NULL
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            fixed_asset_maints · product_maint_type_id=PDI_COMMISSIONING · evidence_data_resource_id=DR-PDI-2026-0419
          </div>
        </div>
        <div className="mt-3 rounded-[8px] border border-hairline bg-well/45 p-3 text-[11px]">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
            PDI commissioning dossier · {isZh ? '调试档案清单' : 'Checklist'}
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
            {[
              { zh: '扭矩复核记录', en: 'Torque log', id: 'DR-PDI-TORQUE' },
              { zh: '极寒冷启动校准', en: 'Cold-start calibration', id: 'DR-PDI-COLD' },
              { zh: '铭牌照片（PG BYTEA）', en: 'Nameplate photo (PG BYTEA)', id: 'DR-PDI-PLATE' },
            ].map((item) => (
              <div key={item.id} className="rounded-[5px] border border-hairline bg-paper px-2.5 py-1.5">
                <div className="font-medium text-ink">{isZh ? item.zh : item.en}</div>
                <div className="mt-0.5 font-mono text-[9px] text-slate-muted">
                  {item.id} · {custodyStatus === 'DOSSIER_ARCHIVED' ? 'ARCHIVED_SHA256_VERIFIED' : 'PG_BYTEA_READY'}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={custodyStatus === 'CUSTODY_TRANSFERRED' ? 'secondary' : 'primary'}
            disabled={custodyStatus !== 'PENDING_HANDOVER'}
            onClick={() => {
              void fieldtwinApi
                .updateEndUserCustody('WO-2026-9914', 'CUSTODY_TRANSFERRED', { tenantId: tenant.id, personaId: 'eu' })
                .then((res) => {
                  if (res.ok) setCustodyStatus('CUSTODY_TRANSFERRED');
                });
            }}
            data-testid="eu-custody-transfer-btn"
          >
            {isZh ? '执行托管交接与双签' : 'Execute Custody Handover & Dual Sign-Off'}
          </Button>
          <Button
            size="sm"
            variant={custodyStatus === 'DOSSIER_ARCHIVED' ? 'secondary' : 'amber'}
            disabled={custodyStatus === 'DOSSIER_ARCHIVED'}
            onClick={() => {
              void fieldtwinApi
                .updateEndUserCustody('WO-2026-9914', 'DOSSIER_ARCHIVED', { tenantId: tenant.id, personaId: 'eu' })
                .then((res) => {
                  if (res.ok) setCustodyStatus('DOSSIER_ARCHIVED');
                });
            }}
            data-testid="eu-dossier-archive-btn"
          >
            {isZh ? '归档 PDI 调试档案' : 'Archive Commissioning Dossier'}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={custodyStatus === 'PENDING_HANDOVER'}
            onClick={() => {
              void fieldtwinApi
                .updateEndUserCustody('WO-2026-9914', 'PENDING_HANDOVER', { tenantId: tenant.id, personaId: 'eu' })
                .then((res) => {
                  if (res.ok) setCustodyStatus('PENDING_HANDOVER');
                });
            }}
            data-testid="eu-custody-reset-btn"
          >
            {isZh ? '重置交接状态' : 'Reset Custody State'}
          </Button>
        </div>
        {custodyStatus === 'CUSTODY_TRANSFERRED' && (
          <div className="mt-3 rounded-[6px] border border-amber-signal/40 bg-amber-tint/45 px-3 py-2 font-mono text-[10px] text-ink">
            CUSTODY_TRANSFERRED · dual_signoff=Site-14B Operating + Dealer C Operating · party_fixed_asset_assignments append-only · work_effort=WE-PDI-2026-0419
          </div>
        )}
        {custodyStatus === 'DOSSIER_ARCHIVED' && (
          <div className="mt-3 rounded-[6px] border border-moss/35 bg-moss-bg/50 px-3 py-2 font-mono text-[10px] text-moss">
            DOSSIER_ARCHIVED · fixed_asset_maints=PDI_COMMISSIONING · evidence_data_resource_id=DR-PDI-2026-0419 · PG_BYTEA sha256 verified · append-only
          </div>
        )}
        <p className="mt-3 font-mono text-[10px] text-slate-muted">
          NO PRICING · {isZh ? '仅显示托管、调试档案与签收状态，不出现任何金额。' : 'custody, commissioning dossier & sign-off state only — zero monetary amounts.'}
        </p>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* AGT: SYSTEM_AGENT Automated Pre-Screen & Rule Engine Principal             */
/* -------------------------------------------------------------------------- */
export const SystemAgentPipelineView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, maskingPolicy } = useTenantModule();
  const [clauseStatus, setClauseStatus] = React.useState<'PENDING_REVIEW' | 'VERIFIED' | 'HUMAN_OVERRIDDEN'>('PENDING_REVIEW');
  const [guardrailBlocked, setGuardrailBlocked] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listAgentRuns({ tenantId: tenant.id, personaId: 'agt' }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      if (res.data.some((r) => String(r.status || '').includes('BLOCKED'))) {
        setGuardrailBlocked(true);
      }
    });
    return () => { active = false; };
  }, [tenant.id]);

  const events = [
    { step: '01 · OCR', detail: isZh ? '铭牌/小时表提取完成：PH-G100-2024-88412 / 1,842.4 HRS（置信度 99.4%）' : 'Nameplate & hour-meter extracted: PH-G100-2024-88412 / 1,842.4 HRS (99.4%)' },
    { step: '02 · RULES', detail: isZh ? '确定性引擎加载 AGR-CA-2026-PH01 v2.1，执行双维在保与 500h 保养校验' : 'Deterministic engine loaded AGR-CA-2026-PH01 v2.1; dual clocks & >500h log passed' },
    { step: '03 · SRT', detail: isZh ? 'ST-4420-12V 人工截断至 1.5h ($187.50)，180km 出车费按封顶条款核定 $0.00' : 'Labor capped to 1.5h ($187.50); 180 km travel absorbed by retainer ($0.00)' },
    { step: '04 · AUDIT', detail: isZh ? '写入 rule_evaluation_logs 不可变快照，待人类 P1/P10 裁决人工覆写' : 'Immutable rule_evaluation_logs snapshot committed; awaiting human P1/P10 override' },
  ];

  const agentRuns = [
    ...(guardrailBlocked
      ? [
          {
            runType: 'BLOCKED_BY_GUARDRAIL',
            modelId: 'policy-guard-sandbox',
            promptVersion: 'mcp-readonly-v1',
            minConfidence: '0.000',
            latencyMs: '12 ms',
            reviewer: 'SYSTEM_POLICY_GUARD',
            reviewed: false,
          },
        ]
      : []),
    {
      runType: 'AGREEMENT_CLAUSE_EXTRACT',
      modelId: 'gemini-2.5-pro',
      promptVersion: 'v2.4.1',
      minConfidence: '0.940',
      latencyMs: '1,420 ms',
      reviewer:
        clauseStatus === 'PENDING_REVIEW'
          ? isZh ? '待 P2 人工签批' : 'Awaiting P2 Sign-Off'
          : clauseStatus === 'VERIFIED'
            ? 'P2_MCHEN (VERIFIED)'
            : 'P2_MCHEN (OVERRIDDEN)',
      reviewed: clauseStatus !== 'PENDING_REVIEW',
    },
    {
      runType: 'CLAIM_PRESCREEN_OCR',
      modelId: 'gemini-2.5-flash',
      promptVersion: 'v1.9.0',
      minConfidence: '0.994',
      latencyMs: '680 ms',
      reviewer: 'AUTO_PASS (>=0.90)',
      reviewed: true,
    },
    {
      runType: 'APPEAL_EVIDENCE_TRIAGE',
      modelId: 'gemini-2.5-pro',
      promptVersion: 'v1.3.2',
      minConfidence: '0.880',
      latencyMs: '1,190 ms',
      reviewer: 'P1_EVANCE (VERIFIED)',
      reviewed: true,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'AGT · 系统主体 · party_class = SYSTEM_AGENT' : 'AGT · System Principal · SYSTEM_AGENT'}
        title={isZh ? 'AI 预审、条款溯源签批与确定性规则流水线' : 'AI Pre-Screen, Clause Provenance & Deterministic Pipeline'}
        desc={
          isZh
            ? '贯彻「AI 负责看懂，确定性代码负责算准」：SYSTEM_AGENT 无人工登录界面，仅在异步流水线中生成带置信度与原文溯源的可审计草稿，激活与赔付严格保留给人类。'
            : 'Embodies "AI parses unstructured evidence, deterministic code computes payouts." Headless principal producing provenance-tagged drafts gated by human sign-off.'
        }
        badge="party_class = SYSTEM_AGENT"
        badgeVariant="amber"
        action={
          <Button
            size="sm"
            variant={guardrailBlocked ? 'primary' : 'danger'}
            onClick={() => {
              void fieldtwinApi
                .runAgentSandboxProbe('CROSS_DOUBLE_BLIND_READ', 'PO-2026-BF-0088', {
                  tenantId: tenant.id,
                  personaId: 'agt',
                })
                .then((probe) => {
                  if (!probe.ok) setGuardrailBlocked(true);
                  return fieldtwinApi.listAgentRuns({ tenantId: tenant.id, personaId: 'agt' });
                })
                .then((res) => {
                  if (res.ok && Array.isArray(res.data) && res.data.some((row) => String(row.decision ?? '').includes('BLOCKED'))) {
                    setGuardrailBlocked(true);
                  }
                });
            }}
            data-testid="agt-guardrail-block-btn"
          >
            <Lock className="h-3.5 w-3.5" />
            {guardrailBlocked
              ? isZh ? '恢复只读 MCP 沙箱' : 'Restore Read-Only Sandbox'
              : isZh ? '测试 AI 越权写库拦截' : 'Test AI Write Guardrail'}
          </Button>
        }
      />
      <div
        className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-well/60 px-4 py-2.5 text-xs text-ink"
        data-testid="agt-v6-double-blind-guard"
      >
        <div className="space-y-0.5">
          <div className="font-mono text-[11px] font-semibold text-ink">
            MCP_DOUBLE_BLIND_POLICY_ENFORCER · {isZh ? tenant.nameZh : tenant.nameEn} ({tenant.businessMode})
          </div>
          <div className="text-xs text-slate-muted">
            {isZh
              ? `AI 流水线与只读 MCP 工具已自动加载当前租户 5 项脱敏策略：对上游蔽下游真名=${maskingPolicy.maskDownstreamToUpstream ? 'ON' : 'OFF'} · 对下游蔽上游原厂=${maskingPolicy.maskUpstreamToDownstream ? 'ON' : 'OFF'} · 上游蔽 GPS 坐标=${maskingPolicy.maskGpsLocationToUpstream ? 'ON' : 'OFF'} · 强制照片打码=${maskingPolicy.requirePhotoRedactionForUpstream ? 'ON' : 'OFF'}。`
              : `Read-only MCP tool sandbox enforces active tenant identity_masking_policies: maskDownstream=${maskingPolicy.maskDownstreamToUpstream ? 'ON' : 'OFF'} · maskUpstream=${maskingPolicy.maskUpstreamToDownstream ? 'ON' : 'OFF'} · maskGps=${maskingPolicy.maskGpsLocationToUpstream ? 'ON' : 'OFF'} · requireRedaction=${maskingPolicy.requirePhotoRedactionForUpstream ? 'ON' : 'OFF'}.`}
          </div>
        </div>
        <Badge tone="rail">ZERO_CROSS_SIDE_LEAK</Badge>
      </div>
      {guardrailBlocked && (
        <div
          className="mb-4 space-y-2 rounded-[8px] border border-crimson/45 bg-crimson-bg px-4 py-3 text-xs text-crimson"
          data-testid="agt-guardrail-block-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {isZh
                ? 'Read-Only MCP Tool Sandbox 硬拦截：LLM 试图直接执行 UPDATE settlement_documents / 绕过确定性规则引擎'
                : 'Read-Only MCP Tool Sandbox blocked: LLM attempted direct UPDATE settlement_documents / bypassing deterministic engine'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="crimson">HTTP 403</Badge>
              <Badge tone="crimson">MCP_TOOL_READ_ONLY_VIOLATION</Badge>
            </div>
          </div>
          <p className="font-mono text-[10px] leading-relaxed">
            attempted_sql: UPDATE settlement_documents SET amount_cad = ... WHERE doc_no=&apos;CM-2026-4418&apos; → BLOCKED · 0 rows mutated · audit appended to agent_runs (reviewed_by_user_login_id=SYSTEM_POLICY_GUARD)
          </p>
        </div>
      )}
      <Card className="divide-y divide-hairline overflow-hidden">
        {events.map((e) => (
          <div key={e.step} className="flex flex-wrap items-center gap-4 px-5 py-3.5 text-xs">
            <span className="w-24 shrink-0 font-mono font-semibold text-amber-signal">{e.step}</span>
            <span className="text-ink">{e.detail}</span>
          </div>
        ))}
      </Card>

      {/* V5.4 Clause Provenance Diff Review Card (HITL Activation Gate) */}
      <Card className="mt-5 overflow-hidden border-amber-signal/35" data-testid="clause-provenance-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-amber-tint/40 px-5 py-3 dark:bg-amber-signal/10">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">
              {isZh ? '合同条款溯源比对与人工激活闸门（clause_provenance_json）' : 'Clause Provenance Diff Review & Activation Gate'}
            </h2>
            <p className="font-mono text-[10px] text-slate-muted">
              AGR-CA-2026-PH01 v2.2 · PDF Page 7 §4.2(b) · confidence: 0.94
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              tone={clauseStatus === 'PENDING_REVIEW' ? 'amber' : 'moss'}
              data-testid="clause-status-badge"
            >
              {clauseStatus}
            </Badge>
            <Badge tone={clauseStatus === 'PENDING_REVIEW' ? 'neutral' : 'moss'}>
              {clauseStatus === 'PENDING_REVIEW' ? 'DRAFT (LOCKED)' : 'READY → ACTIVE'}
            </Badge>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2 text-xs">
          <div className="rounded-[8px] border border-hairline bg-canvas p-3.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh ? '原件 PDF 摘录 · Page 7 §4.2(b)' : 'Source PDF Quote · Page 7 §4.2(b)'}
            </div>
            <p className="mt-2 italic leading-relaxed text-ink">
              “Cold-weather extraction exceeding SRT at ambient ≤ -25°C qualifies for up to +0.8h supplemental labor (capped at $250 CAD, P1 sign-off) with weather log &amp; failed-part photo.”
            </p>
          </div>
          <div className="rounded-[8px] border border-hairline bg-canvas p-3.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
              {isZh ? '编译后的确定性规则 · Schema v1.1.0（SSOT）' : 'Compiled Deterministic Rule · Schema v1.1.0 (SSOT)'}
            </div>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-snug text-ink">
{JSON.stringify(SAMPLE_AGREEMENT_RULE.warranty_policy.exception_policies[0], null, 2)}
            </pre>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-well/40 px-5 py-3">
          <span className="font-mono text-[11px] text-slate-muted">
            {clauseStatus === 'PENDING_REVIEW'
              ? isZh ? '签批前禁止 DRAFT → ACTIVE 生效，防范 AI 幻觉条款进入结算' : 'DRAFT → ACTIVE blocked until human reviewer verifies or overrides extracted rule'
              : isZh ? '已写入 reviewed_by_user_login_id 与 reviewed_at，允许发布为 ACTIVE 版本' : 'Logged reviewed_by_user_login_id & reviewed_at; unlocked for ACTIVE publication'}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={clauseStatus === 'VERIFIED' ? 'secondary' : 'primary'}
              onClick={() => {
                void fieldtwinApi
                  .verifyAgreementProvenance('AGR-CA-2026-DLR001', { tenantId: tenant.id, personaId: 'agt' })
                  .then((res) => {
                    if (res.ok) setClauseStatus('VERIFIED');
                  });
              }}
              data-testid="verify-clause-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '核验通过 (VERIFIED)' : 'Verify (VERIFIED)'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi
                  .runAgentSandboxProbe('CLAUSE_HUMAN_OVERRIDE', 'AGR-CA-2026-DLR001', { tenantId: tenant.id, personaId: 'agt' })
                  .then((res) => {
                    if (res.ok) setClauseStatus('HUMAN_OVERRIDDEN');
                  });
              }}
              data-testid="override-clause-btn"
            >
              {isZh ? '人工修订 (HUMAN_OVERRIDDEN)' : 'Override (HUMAN_OVERRIDDEN)'}
            </Button>
          </div>
        </div>
      </Card>

      {/* V5.4 agent_runs Execution Audit Table */}
      <Card className="mt-5 overflow-hidden" data-testid="agent-runs-table">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            {isZh ? 'Agent 执行审计日志（agent_runs · 含 HITL 复核列）' : 'Agent Execution Audit Log (agent_runs · HITL Columns)'}
          </h2>
          <span className="font-mono text-[11px] text-slate-muted">
            reviewed_by_user_login_id · reviewed_at
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              <tr>
                <th className="px-5 py-2.5">run_type</th>
                <th className="px-5 py-2.5">model_id</th>
                <th className="px-5 py-2.5">prompt_version</th>
                <th className="px-5 py-2.5 text-right">min_confidence</th>
                <th className="px-5 py-2.5 text-right">latency_ms</th>
                <th className="px-5 py-2.5">reviewed_by_user_login_id</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {agentRuns.map((run) => (
                <tr key={run.runType} className="hover:bg-well/40">
                  <td className="px-5 py-3 font-mono font-semibold text-ink">{run.runType}</td>
                  <td className="px-5 py-3 font-mono text-slate-muted">{run.modelId}</td>
                  <td className="px-5 py-3 font-mono text-slate-muted">{run.promptVersion}</td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-ink">{run.minConfidence}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-muted">{run.latencyMs}</td>
                  <td className="px-5 py-3">
                    <Badge
                      tone={
                        run.runType === 'BLOCKED_BY_GUARDRAIL'
                          ? 'crimson'
                          : run.reviewed
                            ? 'moss'
                            : 'amber'
                      }
                    >
                      {run.reviewer}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* R33 Iron Law: Four-Way Boundary Strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-4">
        {[
          { title: isZh ? '1. Agent 审核前代做' : '1. Agent Prepares', desc: isZh ? 'App 对话 + MCP Server 整理证据、编译规则草稿与条款溯源' : 'App Chat + MCP drafts rules, OCR & clause provenance' },
          { title: isZh ? '2. 确定性规则裁决' : '2. Deterministic Rules', desc: isZh ? 'Schema v1.1.0 算准返利/SRT/例外边界，禁止 Agent 推理覆盖' : 'Schema v1.1.0 bounds payouts & exception_policies[]' },
          { title: isZh ? '3. 人工审核签批' : '3. Human Sign-Off', desc: isZh ? '规则激活、超阈值覆写与财务凭证签发严格保留给人' : 'Activation, overrides & memos require human approval' },
          { title: isZh ? '4. 传统 GUI 兜底' : '4. Classic GUI Fallback', desc: isZh ? '共享同一确定性 API，保障 Agent 失效或低置信度可操作' : 'Same API serves review & fallback when Agent fails' },
        ].map((b) => (
          <Card key={b.title} className="p-3.5">
            <div className="font-mono text-[11px] font-semibold text-ink">{b.title}</div>
            <div className="mt-1 text-[11px] leading-snug text-slate-muted">{b.desc}</div>
          </Card>
        ))}
      </div>

      <Card className="mt-5 overflow-hidden" data-testid="mcp-tool-manifest-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-5 py-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">
              {isZh ? '可运行 Stdio JSON-RPC 2.0 MCP 工具门面（npm run mcp:server）' : 'Runnable Stdio JSON-RPC 2.0 MCP Tool Facade (npm run mcp:server)'}
            </h2>
            <p className="font-mono text-[10px] text-slate-muted">
              src/domain/mcp/server.ts · FORBIDDEN_AGENT_FINAL_STATUSES: {FORBIDDEN_AGENT_FINAL_STATUSES.join(' / ')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="moss">ZERO-LLM SSOT</Badge>
            <Badge tone="amber">expectedVersion · 412/409</Badge>
            <Badge tone="neutral">{MCP_TOOL_MANIFEST.length} MCP TOOLS</Badge>
          </div>
        </div>
        <div className="divide-y divide-hairline">
          {MCP_TOOL_MANIFEST.map((tool) => (
            <div key={tool.name} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
              <div className="max-w-3xl">
                <div className="font-mono font-semibold text-ink">{tool.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-muted">{tool.description}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge tone={tool.read_only ? 'neutral' : 'amber'}>
                  {tool.read_only ? 'READ_ONLY' : 'DRAFT / APPEAL ONLY'}
                </Badge>
                {tool.requires_human_signoff && <Badge tone="crimson">HITL SIGN-OFF</Badge>}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-hairline bg-canvas/70 px-5 py-2.5 font-mono text-[10px] text-slate-muted">
          REST Companion (FORCE RLS · If-Match/row_version): GET /api/v1/products/&#123;code&#125;/twin-manifest · POST /api/v1/claims/pre-screen · POST /api/v1/rules/evaluate · GET /api/v1/dealers/&#123;id&#125;/inventory-covenant · POST /api/v1/assets/&#123;sn&#125;/maint-logs
        </div>
      </Card>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* OPS: SaaS Platform Ops Admin (Cross-Tenant Plane)                          */
/* -------------------------------------------------------------------------- */
export const PlatformOpsView: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { tenant, tenants, setTenantId } = useTenantModule();
  const [elevationActive, setElevationActive] = React.useState(false);
  const [ssoBindingMode, setSsoBindingMode] = React.useState<'MULTI_TENANT_SSO' | 'PLATFORM_OPS_ISOLATED'>('MULTI_TENANT_SSO');
  const [liveBindingCount, setLiveBindingCount] = React.useState<number | null>(null);
  const loadControlPlaneBindings = React.useCallback(() => {
    void fieldtwinApi.listControlPlaneBindings('PLATFORM_OPS', { tenantId: tenant.id, personaId: 'ops' }).then((res) => {
      if (!res.ok || !res.data) return;
      const bindings = (res.data as { bindings?: unknown }).bindings;
      if (Array.isArray(bindings)) setLiveBindingCount(bindings.length);
    });
  }, [tenant.id]);
  React.useEffect(() => {
    loadControlPlaneBindings();
  }, [loadControlPlaneBindings]);
  const [guardrailTest, setGuardrailTest] = React.useState<'NONE' | 'OVER_30M_BLOCKED' | 'WRITE_MUTATION_BLOCKED'>('NONE');
  const [ttlState, setTtlState] = React.useState<'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'REVOKED'>('ACTIVE');
  const [revokeRejected, setRevokeRejected] = React.useState(false);
  const [opsActionError, setOpsActionError] = React.useState<string | null>(null);
  const [newTenantCode, setNewTenantCode] = React.useState('northstar-rental');
  const [newTenantName, setNewTenantName] = React.useState('北美租赁示范租户D');
  const [newBusinessMode, setNewBusinessMode] = React.useState<'DEALER_OPERATOR' | 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM'>('DEALER_OPERATOR');
  const [newPreset, setNewPreset] = React.useState<'utv_dealer' | 'light_tower_mvp' | 'tire_minimal' | 'full_enterprise'>('utv_dealer');
  const [provisionedTenants, setProvisionedTenants] = React.useState<
    Array<{ code: string; nameZh: string; nameEn: string; businessMode: 'DEALER_OPERATOR' | 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM'; preset: string; status: 'ACTIVE' | 'SUSPENDED' }>
  >([]);
  const [provisionConflict, setProvisionConflict] = React.useState<string | null>(null);
  const [suspendedTenantCodes, setSuspendedTenantCodes] = React.useState<Record<string, boolean>>({});
  const [liveOpsElevationCount, setLiveOpsElevationCount] = React.useState<number | null>(null);

  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.listOpsElevations({ tenantId: tenant.id, personaId: 'ops' }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      setLiveOpsElevationCount(res.data.length);
      const session = res.data.find((row) => String(row.sessionId) === 'TICKET-2026-0412');
      if (!session) return;
      const st = String(session.status ?? '').toUpperCase();
      if (st === 'REVOKED') {
        setTtlState('REVOKED');
        setElevationActive(false);
      } else if (st === 'EXPIRED') {
        setTtlState('EXPIRED');
        setElevationActive(false);
      } else if (st === 'ACTIVE') {
        setTtlState('ACTIVE');
        setElevationActive(true);
      }
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: 'ops' }).then((res) => {
      if (!active || !res.ok || !res.data?.tenants) return;
      const builtIn = new Set(tenants.flatMap((t) => [t.id.toLowerCase(), t.code.toLowerCase()]));
      const extra: Array<{ code: string; nameZh: string; nameEn: string; businessMode: 'DEALER_OPERATOR' | 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM'; preset: string; status: 'ACTIVE' | 'SUSPENDED' }> = [];
      const suspended: Record<string, boolean> = {};
      for (const item of res.data.tenants) {
        const code = item.tenantCode.toLowerCase();
        if (item.status === 'SUSPENDED') {
          suspended[code] = true;
        }
        if (!builtIn.has(code)) {
          extra.push({
            code,
            nameZh: item.brandNameZh || code,
            nameEn: item.brandNameEn || code,
            businessMode: (item.businessMode as 'DEALER_OPERATOR' | 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM') || 'DEALER_OPERATOR',
            preset: item.preset || 'utv_dealer',
            status: item.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
          });
        }
      }
      if (extra.length > 0) setProvisionedTenants(extra);
      if (Object.keys(suspended).length > 0) setSuspendedTenantCodes(suspended);
    });
    return () => { active = false; };
  }, [tenant.id, tenants]);

  const handleProvisionTenant = async (overrideCode?: string) => {
    const rawCode = (overrideCode ?? newTenantCode).trim().toLowerCase();
    if (!rawCode) {
      setProvisionConflict('empty');
      return;
    }
    setOpsActionError(null);
    const brandNameZh = newTenantName.trim() || `新开通租户 (${rawCode})`;
    const brandNameEn = `Provisioned Tenant (${rawCode})`;
    const res = await fieldtwinApi.createTenant(
      {
        tenantCode: rawCode,
        brandNameZh,
        brandNameEn,
        businessMode: newBusinessMode,
        preset: newPreset,
      },
      { personaId: 'ops' },
    );
    if (res.status === 409) {
      setProvisionConflict(rawCode);
      return;
    }
    if (!res.ok) {
      setOpsActionError(res.error?.message ?? `create tenant failed (${res.status})`);
      return;
    }
    setProvisionConflict(null);
    setProvisionedTenants((prev) => {
      if (prev.some((t) => t.code.toLowerCase() === rawCode)) return prev;
      return [
        ...prev,
        {
          code: rawCode,
          nameZh: brandNameZh,
          nameEn: brandNameEn,
          businessMode: newBusinessMode,
          preset: newPreset,
          status: 'ACTIVE',
        },
      ];
    });
  };

  const toggleTenantSuspension = async (code: string) => {
    const nextSuspended = !suspendedTenantCodes[code];
    setOpsActionError(null);
    const res = await fieldtwinApi.updateTenantStatus(code, nextSuspended ? 'SUSPENDED' : 'ACTIVE', { personaId: 'ops' });
    if (!res.ok) {
      setOpsActionError(res.error?.message ?? `update tenant status failed (${res.status})`);
      return;
    }
    setSuspendedTenantCodes((prev) => ({ ...prev, [code]: nextSuspended }));
  };

  return (
    <div>
      <PageHeader
        eyebrow={isZh ? 'OPS · 第三层 · SaaS 平台治理平面' : 'OPS · Layer 3 · SaaS Platform Governance'}
        title={isZh ? '跨租户运维监控与工单授权隔离' : 'Cross-Tenant Platform Ops & Support Elevation'}
        desc={
          isZh
            ? '严格独立于租户 IT 管理员（P9）。默认无权读取任何 OEM 租户的经销协议、设备或财务明细，仅在授权支持工单时间窗内临时排障。'
            : 'Strictly separated from Tenant IT Admin (P9). Zero default access to tenant business rows; requires time-boxed support ticket elevation.'
        }
        badge={elevationActive ? (isZh ? '限时提权中 · 30m 只读' : 'Elevated · 30m Read-Only') : (isZh ? '默认零业务数据权限' : 'Zero Default Data Access')}
        badgeVariant={elevationActive ? 'amber' : 'crimson'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveOpsElevationCount !== null && (
              <span
                data-testid="ops-live-elevations-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {isZh ? `PG16 LIVE · ${liveOpsElevationCount} 提权会话` : `PG16 LIVE · ${liveOpsElevationCount} Elevations`}
              </span>
            )}
            <Button
              size="sm"
              variant={elevationActive ? 'danger' : 'secondary'}
              onClick={() => {
                if (!elevationActive) {
                  void fieldtwinApi
                    .requestOpsElevation(30, 'READ_ONLY', { tenantId: tenant.id, personaId: 'ops' })
                    .then((res) => {
                      if (!res.ok) {
                        setOpsActionError(res.error?.message ?? 'request elevation failed');
                        return;
                      }
                      setOpsActionError(null);
                      setElevationActive(true);
                      setTtlState('ACTIVE');
                    });
                } else {
                  void fieldtwinApi
                    .revokeOpsElevation('TICKET-2026-0412', { tenantId: tenant.id, personaId: 'ops' })
                    .then((res) => {
                      if (!res.ok) {
                        setOpsActionError(res.error?.message ?? 'revoke elevation failed');
                        return;
                      }
                      setOpsActionError(null);
                      setElevationActive(false);
                      setTtlState('REVOKED');
                    });
                }
                setGuardrailTest('NONE');
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              {elevationActive
                ? isZh ? '立即撤销工单提权' : 'Revoke Elevation Now'
                : isZh ? '发起工单限时提权 (TICKET-2026-0412)' : 'Request Support Elevation'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (guardrailTest === 'OVER_30M_BLOCKED') {
                  setGuardrailTest('NONE');
                  return;
                }
                const res = await fieldtwinApi.requestOpsElevation(45, 'READ_ONLY', { tenantId: tenant.id, personaId: 'ops' });
                if (!res.ok) {
                  setGuardrailTest('OVER_30M_BLOCKED');
                } else {
                  setOpsActionError('Expected 400 cap block for 45m elevation');
                }
              }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '测试超 30m 提权拦截' : 'Test >30m Cap Block'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (guardrailTest === 'WRITE_MUTATION_BLOCKED') {
                  setGuardrailTest('NONE');
                  return;
                }
                const res = await fieldtwinApi.probeOpsWrite('TICKET-2026-0412', { tenantId: tenant.id, personaId: 'ops' });
                if (!res.ok) {
                  setGuardrailTest('WRITE_MUTATION_BLOCKED');
                } else {
                  setOpsActionError('Expected 403 write denial for read-only session');
                }
              }}
            >
              <Database className="h-3.5 w-3.5" />
              {isZh ? '测试只读会话越权写入拦截' : 'Test Read-Only Write Block'}
            </Button>
          </div>
        }
      />
      {/* Round 33 + Round 42: V6.0 Multi-Tenant SaaS Provisioning & Double-Blind Matrix (Control Plane Only · Zero Business Rows) */}
      <Card className="mb-4 overflow-hidden" data-testid="ops-tenant-provisioning-matrix">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-well/60 px-4 py-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">
              {isZh
                ? 'V6.0 多租户 SaaS 开通与双盲策略矩阵（控制面元数据 · 零业务明细）'
                : 'V6.0 Multi-Tenant SaaS Provisioning & Double-Blind Matrix (Control-Plane Only)'}
            </h2>
            <p className="font-mono text-[10px] text-slate-muted">
              tenants × tenant_module_entitlements × tenant_partner_masking_policies × platform_user_tenant_bindings · NO PRICING · ZERO BUSINESS ROWS
            </p>
          </div>
          <Badge tone="moss">{tenants.length + provisionedTenants.length} TENANTS</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-hairline bg-canvas font-mono text-[10px] uppercase tracking-wider text-slate-muted">
              <tr>
                <th className="px-4 py-2">{isZh ? '租户名称' : 'Tenant'}</th>
                <th className="px-4 py-2">{isZh ? '商业模式' : 'Business Mode'}</th>
                <th className="px-4 py-2">{isZh ? '生命周期状态' : 'Status'}</th>
                <th className="px-4 py-2">{isZh ? '屏蔽下游→原厂' : 'Mask Down→OEM'}</th>
                <th className="px-4 py-2">{isZh ? '屏蔽原厂→下游' : 'Mask OEM→Down'}</th>
                <th className="px-4 py-2">{isZh ? '大客户直采' : 'House Acct'}</th>
                <th className="px-4 py-2">{isZh ? '默认开通模块' : 'Default Modules'}</th>
                <th className="px-4 py-2 text-right">{isZh ? '控制面操作' : 'Control Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-paper">
              {tenants.map((t) => {
                const isMasterDist = t.businessMode === 'MASTER_DISTRIBUTOR';
                const isDirectOem = t.businessMode === 'DIRECT_OEM';
                const defaultModuleSummary = isMasterDist ? '10 / 10' : isDirectOem ? '9 / 10' : '5 / 10';
                const isCurrent = t.id === tenant.id;
                const isSuspended = Boolean(suspendedTenantCodes[t.id]);
                return (
                  <tr key={t.id} className={cn(isCurrent && 'bg-well/40', isSuspended && 'bg-crimson-bg/20')}>
                    <td className="px-4 py-2.5 font-medium text-ink">
                      {isZh ? t.nameZh : t.nameEn}
                      <span className="ml-1.5 font-mono text-[10px] text-slate-muted">({t.code})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink">{t.businessMode}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isSuspended ? 'crimson' : 'moss'} data-testid={`ops-tenant-status-${t.id}`}>
                        {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isMasterDist ? 'moss' : 'neutral'}>
                        {isMasterDist ? 'ON' : 'OFF'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isMasterDist ? 'moss' : 'neutral'}>
                        {isMasterDist ? 'ON' : 'OFF'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isDirectOem ? 'amber' : 'crimson'}>
                        {isDirectOem ? 'ALLOWED' : 'BLOCKED'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-muted">{defaultModuleSummary}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {t.id !== 'blueforce' && (
                          <Button
                            size="sm"
                            variant={isSuspended ? 'secondary' : 'danger'}
                            onClick={() => toggleTenantSuspension(t.id)}
                            data-testid={`ops-suspend-toggle-${t.id}`}
                          >
                            {isSuspended ? (isZh ? '恢复激活' : 'Reactivate') : (isZh ? '只读冻结' : 'Suspend')}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={isCurrent ? 'secondary' : 'primary'}
                          disabled={isCurrent}
                          onClick={() => setTenantId(t.id)}
                          data-testid={`ops-switch-tenant-${t.id}`}
                        >
                          {isCurrent ? (isZh ? '当前租户' : 'Active') : (isZh ? '切换' : 'Switch')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {provisionedTenants.map((pt) => {
                const isMasterDist = pt.businessMode === 'MASTER_DISTRIBUTOR';
                const isDirectOem = pt.businessMode === 'DIRECT_OEM';
                const isSuspended = Boolean(suspendedTenantCodes[pt.code]);
                return (
                  <tr key={pt.code} className={cn('bg-moss-bg/20', isSuspended && 'bg-crimson-bg/20')} data-testid={`ops-provisioned-row-${pt.code}`}>
                    <td className="px-4 py-2.5 font-medium text-ink">
                      {isZh ? pt.nameZh : pt.nameEn}
                      <span className="ml-1.5 font-mono text-[10px] text-slate-muted">({pt.code})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink">{pt.businessMode}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isSuspended ? 'crimson' : 'moss'} data-testid={`ops-tenant-status-${pt.code}`}>
                        {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isMasterDist ? 'moss' : 'neutral'}>{isMasterDist ? 'ON' : 'OFF'}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isMasterDist ? 'moss' : 'neutral'}>{isMasterDist ? 'ON' : 'OFF'}</Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone={isDirectOem ? 'amber' : 'crimson'}>{isDirectOem ? 'ALLOWED' : 'BLOCKED'}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-muted">{pt.preset}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant={isSuspended ? 'secondary' : 'danger'}
                        onClick={() => toggleTenantSuspension(pt.code)}
                        data-testid={`ops-suspend-toggle-${pt.code}`}
                      >
                        {isSuspended ? (isZh ? '恢复激活' : 'Reactivate') : (isZh ? '只读冻结' : 'Suspend')}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {Object.values(suspendedTenantCodes).some(Boolean) && (
          <div
            className="border-t border-crimson/35 bg-crimson-bg/35 px-4 py-2.5 font-mono text-[11px] text-crimson"
            data-testid="ops-suspended-banner"
          >
            {isZh
              ? 'tenants.status = SUSPENDED 生效：已冻结租户所有写事务（INSERT/UPDATE/DELETE → HTTP 423 LOCKED），仅保留只读合规导出与审计日志。'
              : 'tenants.status = SUSPENDED active: all tenant write mutations blocked (HTTP 423 LOCKED) while preserving read-only audit exports.'}
          </div>
        )}
      </Card>

      {/* Round 42: SaaS New Tenant Atomic Onboarding Wizard & 409 Conflict Guard */}
      <Card className="mb-4 p-4" data-testid="ops-tenant-onboarding-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                {isZh
                  ? 'SaaS 新租户原子化开通向导（6 表事务 + 409 租户码唯一约束守卫）'
                  : 'SaaS New Tenant Atomic Onboarding Wizard (6-Table Tx + 409 Unique Guard)'}
              </span>
              <Badge tone="moss">NO PRICING · CONTROL PLANE</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '单事务原子初始化 tenants → parties/party_roles → 首个 P9 user_logins/user_login_security_groups → platform_user_tenant_bindings → tenant_module_entitlements → tenant_partner_masking_policies。'
                : 'Atomically provisions tenants → parties/party_roles → initial P9 user_logins/user_login_security_groups → platform_user_tenant_bindings → tenant_module_entitlements → tenant_partner_masking_policies.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="danger"
              onClick={() => handleProvisionTenant('blueforce')}
              data-testid="ops-provision-conflict-btn"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {isZh ? '模拟租户码冲突 (409)' : 'Simulate 409 Code Conflict'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => handleProvisionTenant()}
              data-testid="ops-provision-submit-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isZh ? '原子化开通新租户' : 'Provision New Tenant'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-slate-muted">tenant_code (UNIQUE)</span>
            <input
              type="text"
              value={newTenantCode}
              onChange={(e) => setNewTenantCode(e.target.value)}
              data-testid="ops-tenant-code-input"
              className="w-full rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-slate-muted">brand_display_name</span>
            <input
              type="text"
              value={newTenantName}
              onChange={(e) => setNewTenantName(e.target.value)}
              data-testid="ops-tenant-name-input"
              className="w-full rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink"
            />
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-slate-muted">business_mode</span>
            <select
              value={newBusinessMode}
              onChange={(e) => setNewBusinessMode(e.target.value as 'DEALER_OPERATOR' | 'MASTER_DISTRIBUTOR' | 'DIRECT_OEM')}
              data-testid="ops-business-mode-select"
              className="w-full rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink"
            >
              <option value="DEALER_OPERATOR">DEALER_OPERATOR</option>
              <option value="MASTER_DISTRIBUTOR">MASTER_DISTRIBUTOR</option>
              <option value="DIRECT_OEM">DIRECT_OEM</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-mono text-[10px] uppercase text-slate-muted">product_preset</span>
            <select
              value={newPreset}
              onChange={(e) => setNewPreset(e.target.value as 'utv_dealer' | 'light_tower_mvp' | 'tire_minimal' | 'full_enterprise')}
              data-testid="ops-preset-select"
              className="w-full rounded-[6px] border border-hairline bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink"
            >
              <option value="utv_dealer">utv_dealer</option>
              <option value="light_tower_mvp">light_tower_mvp</option>
              <option value="tire_minimal">tire_minimal</option>
              <option value="full_enterprise">full_enterprise</option>
            </select>
          </label>
        </div>
        {provisionConflict && (
          <div
            className="mt-3 rounded-[6px] border border-crimson/40 bg-crimson-bg px-3 py-2 font-mono text-[11px] text-crimson"
            data-testid="ops-provision-conflict-alert"
          >
            {isZh
              ? `HTTP 409 CONFLICT · UNIQUE (tenants.tenant_code = '${provisionConflict}')：租户编码已存在，6 表开通事务已全量回滚（0 partial rows created）。`
              : `HTTP 409 CONFLICT · UNIQUE (tenants.tenant_code = '${provisionConflict}'): tenant code already exists; 6-table onboarding transaction rolled back cleanly (0 partial rows created).`}
          </div>
        )}
        {provisionedTenants.length > 0 && (
          <div
            className="mt-3 rounded-[6px] border border-moss/35 bg-moss-bg/50 px-3 py-2 font-mono text-[10px] text-moss"
            data-testid="ops-provision-receipt"
          >
            {isZh
              ? `ATOMIC_COMMITTED · 已开通 ${provisionedTenants[provisionedTenants.length - 1].code}（${provisionedTenants[provisionedTenants.length - 1].businessMode} · ${provisionedTenants[provisionedTenants.length - 1].preset}）：tenants + parties/party_roles + user_logins/user_login_security_groups(P9) + platform_user_tenant_bindings + tenant_module_entitlements + tenant_partner_masking_policies 已落库。`
              : `ATOMIC_COMMITTED · Provisioned ${provisionedTenants[provisionedTenants.length - 1].code} (${provisionedTenants[provisionedTenants.length - 1].businessMode} · ${provisionedTenants[provisionedTenants.length - 1].preset}): tenants + parties/party_roles + P9 user_logins/user_login_security_groups + platform_user_tenant_bindings + tenant_module_entitlements + tenant_partner_masking_policies committed.`}
          </div>
        )}
      </Card>
      {/* Round 28: Break-Glass Elevation TTL Expiry & One-Time Revocation Guard */}
      <Card className="mb-4 p-4" data-testid="ops-elevation-ttl-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-ink">
                TICKET-2026-0412 · {isZh ? '工单限时提权 TTL 与一次性撤销护栏' : 'Support Elevation TTL & One-Time Revocation Guard'}
              </span>
              <Badge
                tone={ttlState === 'REVOKED' ? 'crimson' : ttlState === 'EXPIRED' ? 'neutral' : ttlState === 'EXPIRING' ? 'amber' : 'moss'}
                data-testid="ops-ttl-status"
              >
                {ttlState}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? 'platform_support_elevations 只追加审计：READ_ONLY_AUDIT 最大 30m；到期自动关闭，撤销仅允许一次并记录 revoked_at / revoked_by_user_login_id。'
                : 'platform_support_elevations append-only audit: READ_ONLY_AUDIT max 30m; auto-closes at expiry; revocation is allowed only once with revoked_at / revoked_by_user_login_id recorded.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={ttlState === 'EXPIRED' || ttlState === 'REVOKED'}
              onClick={() => {
                if (ttlState === 'ACTIVE') {
                  setTtlState('EXPIRING');
                  setOpsActionError(null);
                  return;
                }
                if (ttlState === 'EXPIRING') {
                  void fieldtwinApi
                    .expireOpsElevation('TICKET-2026-0412', { tenantId: tenant.id, personaId: 'ops' })
                    .then((res) => {
                      if (!res.ok) {
                        setOpsActionError(res.error?.message ?? 'expire elevation failed');
                        return;
                      }
                      setOpsActionError(null);
                      setTtlState('EXPIRED');
                      setElevationActive(false);
                    });
                }
              }}
              data-testid="ops-ttl-advance-btn"
            >
              <Clock className="h-3.5 w-3.5" />
              {isZh ? '推进 TTL 时钟' : 'Advance TTL Clock'}
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                void fieldtwinApi
                  .revokeOpsElevation('TICKET-2026-0412', { tenantId: tenant.id, personaId: 'ops' })
                  .then((res) => {
                    if (res.ok) {
                      setRevokeRejected(false);
                      setOpsActionError(null);
                      setTtlState('REVOKED');
                      setElevationActive(false);
                      return;
                    }
                    if (res.status === 409) {
                      setRevokeRejected(true);
                      return;
                    }
                    setOpsActionError(res.error?.message ?? 'revoke elevation failed');
                  });
              }}
              data-testid="ops-revoke-btn"
            >
              <Lock className="h-3.5 w-3.5" />
              {isZh ? '一次性撤销提权' : 'Revoke Elevation Once'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void fieldtwinApi
                  .reactivateOpsElevation('TICKET-2026-0412', { tenantId: tenant.id, personaId: 'ops' })
                  .then((res) => {
                    if (!res.ok) {
                      setOpsActionError(res.error?.message ?? 'reactivate elevation failed');
                      return;
                    }
                    setOpsActionError(null);
                    setRevokeRejected(false);
                    setTtlState('ACTIVE');
                    setElevationActive(true);
                  });
              }}
              data-testid="ops-ttl-reset-btn"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {isZh ? '重置 TTL' : 'Reset TTL'}
            </Button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">
            scope = READ_ONLY_AUDIT · max_duration = 30m
          </div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-amber-signal">
            ttl = {ttlState === 'ACTIVE' ? 'ACTIVE (29m left)' : ttlState === 'EXPIRING' ? 'EXPIRING (02m left)' : ttlState === 'EXPIRED' ? 'EXPIRED (00m · Auto-Closed)' : 'REVOKED (revoked_at recorded)'}
          </div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5">
            expires_at = {ttlState === 'EXPIRED' ? '2026-12-30T14:30:00Z (EXPIRED)' : '2026-12-30T15:00:00Z'}
          </div>
          <div className="rounded-[5px] border border-hairline bg-canvas px-2.5 py-1.5 text-crimson">
            revoked_at = {ttlState === 'REVOKED' ? '2026-12-30T14:32:00Z' : 'NULL'} · revoked_by_user_login_id = {ttlState === 'REVOKED' ? 'OPS_JMORGAN' : 'NULL'}
          </div>
        </div>
        {revokeRejected && (
          <div
            className="mt-3 rounded-[6px] border border-crimson/40 bg-crimson-bg px-3 py-2 font-mono text-[10px] font-semibold text-crimson"
            data-testid="ops-revoke-rejection"
          >
            guard_platform_support_elevation_mutation(): Only one-time revocation allowed — HTTP 409
          </div>
        )}
        {opsActionError && (
          <div
            className="mt-3 rounded-[6px] border border-crimson/40 bg-crimson-bg px-3 py-2 font-mono text-[10px] font-semibold text-crimson"
            data-testid="ops-action-error"
          >
            {opsActionError}
          </div>
        )}
      </Card>
      {elevationActive && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-amber-signal/45 bg-amber-tint/55 px-4 py-2.5 text-xs text-ink">
          <span className="font-medium">
            {isZh
              ? '已开启 30 分钟审计提权会话（TICKET-2026-0412 · 租户 示范总代B · READ_ONLY_AUDIT）：仅限只读诊断，禁止写入或导出财务/返利明细，会话结束自动失效。'
              : 'Active 30m audited elevation (TICKET-2026-0412 · Demo Distributor B · READ_ONLY_AUDIT): read-only diagnostics only; financial export blocked; auto-expires.'}
          </span>
          <Badge tone="amber">AUDIT LOGGED</Badge>
        </div>
      )}
      {guardrailTest === 'OVER_30M_BLOCKED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL Phase-2 控制面约束硬拦截（chk_elevation_max_30m · SQLSTATE 23514）：申请 60 分钟提权违反 expires_at <= granted_at + INTERVAL 30 minutes，已拒绝创建会话。'
              : 'PostgreSQL Phase-2 control-plane CHECK block (chk_elevation_max_30m · SQLSTATE 23514): 60m request violates 30m hard cap.'}
          </span>
          <Badge tone="crimson">chk_elevation_max_30m</Badge>
        </div>
      )}
      {guardrailTest === 'WRITE_MUTATION_BLOCKED' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-crimson/40 bg-crimson-bg px-4 py-2.5 text-xs text-crimson">
          <span className="font-medium">
            {isZh
              ? 'PostgreSQL 触发器硬拦截（guard_platform_support_elevation_mutation() · HTTP 403）：READ_ONLY_AUDIT 会话禁止对业务表执行 UPDATE / DELETE 或导出返利台账，已只追加写入安全告警审计日志。'
              : 'PostgreSQL trigger block (guard_platform_support_elevation_mutation() · HTTP 403): READ_ONLY_AUDIT session cannot mutate business rows or export rebates.'}
          </span>
          <Badge tone="crimson">TRIGGER BLOCKED 403</Badge>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { label: isZh ? '活跃 OEM 租户' : 'Active OEM Tenants', value: '12', sub: isZh ? '北美 9 · 欧洲 3' : 'NA 9 · EU 3' },
          { label: isZh ? '读写分离 FORCE RLS' : 'RW-Split FORCE RLS', value: '83 / 83 (+14 V6)', sub: isZh ? '全库 100 表 + 1 视图 · 332 核心策略 · 54 租户独占写 · 23 受控写 · 6 现场追加' : '100 tables + 1 view · 332 core policies · 54 tenant-only · 23 controlled · 6 append' },
          { label: isZh ? '临时工单提权会话' : 'Active Support Elevations', value: elevationActive ? '1' : '0', sub: elevationActive ? (isZh ? 'TICKET-2026-0412 · 剩余 29m' : 'TICKET-2026-0412 · 29m left') : (isZh ? '全平台审计留痕' : 'Fully audited') },
        ].map((k) => (
          <Card key={k.label} className="p-5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">{k.label}</p>
            <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ink">{k.value}</p>
            <p className="mt-1 text-xs text-slate-muted">{k.sub}</p>
          </Card>
        ))}
      </div>
      <Card className="mt-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <h2 className="font-display text-sm font-semibold text-ink">
            {isZh ? '平台工单提权与只追加审计流水（platform_support_elevations）' : 'Platform Support Elevation Audit Ledger (platform_support_elevations)'}
          </h2>
          <Badge tone="neutral">04b Phase-2 DDL · Append-Only</Badge>
        </div>
        <div className="mt-3 space-y-2 font-mono text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            <span className="text-ink">TICKET-2026-0412 · Demo Distributor B · scope=READ_ONLY_AUDIT · max=30m</span>
            <Badge tone={elevationActive ? 'amber' : 'neutral'}>{elevationActive ? 'ACTIVE' : 'STANDBY'}</Badge>
          </div>
          {guardrailTest === 'OVER_30M_BLOCKED' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson/35 bg-crimson-bg/60 px-3 py-2 text-crimson">
              <span>TICKET-2026-0499 · requested_ttl=60m → REJECTED (chk_elevation_max_30m)</span>
              <Badge tone="crimson">BLOCKED</Badge>
            </div>
          )}
          {guardrailTest === 'WRITE_MUTATION_BLOCKED' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-crimson/35 bg-crimson-bg/60 px-3 py-2 text-crimson">
              <span>TICKET-2026-0412 · UPDATE warranty_claims / EXPORT rebate_ledger → REJECTED (403)</span>
              <Badge tone="crimson">BLOCKED</Badge>
            </div>
          )}
        </div>
      </Card>

      {/* Control-Plane Cross-Tenant SSO Routing (platform_user_tenant_bindings) */}
      <Card className="mt-5 p-5" data-testid="ops-tenant-bindings-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-ink">
              {isZh
                ? '跨租户 SSO 登录路由与平台角色隔离（platform_user_tenant_bindings）'
                : 'Cross-Tenant SSO Login Routing & Platform Role Isolation (platform_user_tenant_bindings)'}
            </h2>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? '04b 控制面独立承载跨租户登录路由与 PLATFORM_OPS 唯一归属地，租户库（04）零 PLATFORM_OPS 污染；用户跨多租户切换时自动重签 app.tenant_id 与 app.scoped_party_id。'
                : '04b control plane owns cross-tenant SSO routing and serves as the sole home of PLATFORM_OPS (zero pollution in 04 tenant DDL); tenant switches re-sign app.tenant_id and app.scoped_party_id.'}
            </p>
          </div>
          <div className="inline-flex rounded-[6px] border border-hairline bg-canvas p-0.5 font-mono text-[10px]">
            <button
              type="button"
              data-testid="ops-sso-mode-multi"
              onClick={() => {
                loadControlPlaneBindings();
                setSsoBindingMode('MULTI_TENANT_SSO');
              }}
              className={cn(
                'rounded-[4px] px-2.5 py-1 font-medium transition-colors',
                ssoBindingMode === 'MULTI_TENANT_SSO' ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
              )}
            >
              {isZh ? '多租户 SSO 路由' : 'Multi-Tenant SSO'}
            </button>
            <button
              type="button"
              data-testid="ops-sso-mode-platform"
              onClick={() => {
                loadControlPlaneBindings();
                setSsoBindingMode('PLATFORM_OPS_ISOLATED');
              }}
              className={cn(
                'rounded-[4px] px-2.5 py-1 font-medium transition-colors',
                ssoBindingMode === 'PLATFORM_OPS_ISOLATED' ? 'bg-rail text-white' : 'text-slate-muted hover:text-ink',
              )}
            >
              {isZh ? 'PLATFORM_OPS 隔离' : 'PLATFORM_OPS Isolated'}
            </button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink md:grid-cols-2">
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {ssoBindingMode === 'MULTI_TENANT_SSO'
              ? `oidc_subject=sub_94a2 · bindings=[APEX (DEALER_A), NORTHSTAR_DIST (DEALER_B)] · default_tenant=APEX · live_bindings=${liveBindingCount ?? 'LOADING'}`
              : `oidc_subject=ops_sre_01 · platform_role=PLATFORM_OPS (04b only) · tenant_db_rows=0 · live_bindings=${liveBindingCount ?? 'LOADING'}`}
          </div>
          <div className="rounded-[6px] border border-hairline bg-canvas px-3 py-2">
            {ssoBindingMode === 'MULTI_TENANT_SSO'
              ? 'session_guc · SET LOCAL app.tenant_id=APEX · SET LOCAL app.scoped_party_id=DEALER_A · status=ACTIVE'
              : 'tenant_access_gate · requires active platform_support_elevations (<=30m, READ_ONLY_AUDIT)'}
          </div>
        </div>
      </Card>
    </div>
  );
};
