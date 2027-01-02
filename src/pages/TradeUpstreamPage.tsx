import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Ship,
  Package,
  FileText,
  DollarSign,
  CheckCircle2,
  ArrowRight,
  Lock,
  Layers,
  Anchor,
  AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';
import { fieldtwinApi } from '@/api/fieldtwinApi';
import { cn } from '@/lib/utils';

type TradeTab = 'catalog' | 'rfq' | 'orders' | 'logistics';

const SUPPLIER_CATALOG = [
  {
    sku: 'BF-LT20-LED',
    nameZh: 'LT20-LED 20kW 极寒移动照明灯塔',
    nameEn: 'LT20-LED 20kW Arctic Mobile Light Tower',
    factoryZh: '原厂A（整机制造工厂 · 华东基地）',
    factoryEn: 'OEM Factory A (East China Plant)',
    fobUsd: '$14,800 USD',
    dealerQuoteCad: '$28,500 CAD',
    leadTime: '35d',
    category: 'LIGHT_TOWER',
  },
  {
    sku: 'BF-UTV-800',
    nameZh: 'UTV-800 四驱油田作业车',
    nameEn: 'UTV-800 4x4 Oilfield Utility Vehicle',
    factoryZh: '原厂F（非道路车辆制造厂）',
    factoryEn: 'OEM Factory F (Off-Road Vehicles)',
    fobUsd: '$9,200 USD',
    dealerQuoteCad: '$18,900 CAD',
    leadTime: '28d',
    category: 'UTV',
  },
  {
    sku: 'BF-OTR-24R',
    nameZh: 'OTR-24R 矿用全钢工程轮胎',
    nameEn: 'OTR-24R Heavy-Duty Mining Tire',
    factoryZh: '原厂G（工程轮胎制造厂）',
    factoryEn: 'OEM Factory G (Mining Tires)',
    fobUsd: '$680 USD',
    dealerQuoteCad: '$1,450 CAD',
    leadTime: '18d',
    category: 'TIRE',
  },
] as const;

export const TradeUpstreamPage: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const { persona } = usePersona();
  const { tenant, modules, toggleModule, maskingPolicy } = useTenantModule();

  const [activeTab, setActiveTab] = React.useState<TradeTab>('catalog');
  const [rfqConverted, setRfqConverted] = React.useState(false);
  const [fxShockActive, setFxShockActive] = React.useState(false);
  const [milestoneStep, setMilestoneStep] = React.useState<number>(2); // 1=Deposit, 2=Production, 3=Pre-Ship, 4=Customs
  const [orderLinkType, setOrderLinkType] = React.useState<'BACK_TO_BACK' | 'SPLIT_ALLOCATION' | 'CONSOLIDATED_SOURCING' | 'DROPSHIP'>('BACK_TO_BACK');
  const [customsHoldActive, setCustomsHoldActive] = React.useState(false);
  const [intakedToAssets, setIntakedToAssets] = React.useState(false);
  const [dispatchingDealer, setDispatchingDealer] = React.useState(false);
  const [dealerDispatchResult, setDealerDispatchResult] = React.useState<{
    shipmentId: string;
    dealerCode: string;
    quantity: number;
  } | null>(null);
  const [dealerDispatchError, setDealerDispatchError] = React.useState<string | null>(null);
  const [liveOverview, setLiveOverview] = React.useState<{ doubleBlindIsolated?: boolean; fxCadPerUsd?: number; oceanBlNo?: string } | null>(null);
  const [catalogItems, setCatalogItems] = React.useState<Array<{ sku: string; nameZh: string; nameEn: string; factoryZh?: string; factoryEn?: string; fobUsd?: string; dealerQuoteCad?: string; leadTime: string; category: string }>>([...SUPPLIER_CATALOG]);
  const [catalogLiveSource, setCatalogLiveSource] = React.useState<string | null>(null);

  // Hydrate persisted PostgreSQL 16 trade state on mount / F5 reload
  React.useEffect(() => {
    let active = true;
    void fieldtwinApi.getTradeCatalog({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data?.items)) return;
      setCatalogItems(res.data.items);
      setCatalogLiveSource(res.data.source || 'supplier_products');
    });
    void fieldtwinApi.getTradeOverview({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data) return;
      const ov = res.data as {
        doubleBlindIsolated?: boolean;
        rfqConverted?: boolean;
        paymentMilestoneStep?: number;
        intakeCompleted?: boolean;
        customsStatus?: string;
        fxCadPerUsd?: number;
        oceanBlNo?: string;
      };
      setLiveOverview({
        doubleBlindIsolated: ov.doubleBlindIsolated,
        fxCadPerUsd: ov.fxCadPerUsd,
        oceanBlNo: ov.oceanBlNo,
      });
      if (ov.rfqConverted) setRfqConverted(true);
      if (typeof ov.paymentMilestoneStep === 'number' && ov.paymentMilestoneStep >= 1) {
        setMilestoneStep(ov.paymentMilestoneStep);
      }
      if (ov.intakeCompleted) setIntakedToAssets(true);
      if (ov.customsStatus === 'CUSTOMS_CLEARED') setCustomsHoldActive(false);
    });
    void fieldtwinApi.getTradeOrderLinks({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data?.activeLinkType) return;
      setOrderLinkType(res.data.activeLinkType);
    });
    void fieldtwinApi.getWorkspaceState({ tenantId: tenant.id, personaId: persona.id }).then((res) => {
      if (!active || !res.ok || !res.data?.trade) return;
      const t = res.data.trade;
      if (t.rfqConverted) setRfqConverted(true);
      if (typeof t.milestoneStep === 'number' && t.milestoneStep >= 1) setMilestoneStep(t.milestoneStep);
      if (t.intakeCompleted) setIntakedToAssets(true);
      if (t.customsCleared) setCustomsHoldActive(false);
    });
    return () => {
      active = false;
    };
  }, [tenant.id, persona.id]);

  if (!modules.tradeUpstream) {
    return (
      <div data-testid="module-disabled-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-amber-tint text-amber-signal">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <Badge tone="amber">MODULE_NOT_ENTITLED · tradeUpstream = false</Badge>
              <h1 className="font-display text-lg font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `双向贸易前半段模块未在租户「${tenant.nameZh}」中启用`
                  : `Two-Way Trade Module Is Disabled for "${tenant.nameEn}"`}
              </h1>
              <p className="text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '运行时模块守卫已拦截访问（tenant_module_entitlements.enabled = false）。当前租户按品类/套餐关闭了上游采购与海运贸易前半段，仅运行核心台账、GPS 监控与质保理赔。'
                  : 'Runtime module guard blocked access (tenant_module_entitlements.enabled = false). This tenant runs core Registry, GPS Telemetry, and Warranty without the Phase D Trade extension.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button
                  size="sm"
                  variant="primary"
                  data-testid="enable-module-btn"
                  onClick={() => toggleModule('tradeUpstream')}
                >
                  {isZh ? '一键启用双向贸易模块 (tradeUpstream)' : 'Enable Two-Way Trade Module'}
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

  const isPricingRestricted = ['p4', 'p6', 'p8', 'p9', 'p11', 'eu', 'ops', 'oem_a'].includes(persona.id);

  if (isPricingRestricted) {
    return (
      <div data-testid="trade-pricing-restricted-guard" className="mx-auto max-w-2xl py-10">
        <Card className="border-amber-signal/40 p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-amber-tint text-amber-signal">
              <Lock className="h-5 w-5" />
            </div>
            <div className="space-y-2">
              <Badge tone="amber">NO PRICING · RBAC_TRADE_PRICING_MASKED</Badge>
              <h1 className="font-display text-lg font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `当前角色（${persona.code} · ${persona.roleZh}）无权查看双向贸易报价与成本`
                  : `Commercial Trade Pricing & Quotes Are Restricted for ${persona.code} (${persona.roleEn})`}
              </h1>
              <p className="text-xs leading-relaxed text-slate-muted">
                {isZh
                  ? '根据最小权限与双盲保密原则（NO PRICING），上游工厂出厂成本、经销报价、付款节点金额与毛利率仅对授权商务/财务角色开放。'
                  : 'Under least-privilege and double-blind confidentiality (NO PRICING), factory FOB costs, dealer quotes, payment milestone amounts, and margins are hidden from this role.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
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

  const isDownstreamIsolated =
    (persona.id === 'p7' || persona.id === 'p12') && maskingPolicy.maskUpstreamToDownstream;

  if (isDownstreamIsolated) {
    const dealerMilestones = [
      {
        step: 1,
        labelZh: '30% 订货定金已确认（SO-2026-CA-088）',
        labelEn: '30% Order Deposit Confirmed (SO-2026-CA-088)',
        amount: '$85,500 CAD',
      },
      {
        step: 2,
        labelZh: `${tenant.nameZh} 备货与出库前质检`,
        labelEn: `${tenant.nameEn} Allocation & Pre-Delivery QC`,
        amount: 'QC PASS',
      },
      {
        step: 3,
        labelZh: '50% 发运前进度款（北美仓发运通知）',
        labelEn: '50% Pre-Dispatch Milestone (NA Warehouse Dispatch)',
        amount: '$142,500 CAD',
      },
      {
        step: 4,
        labelZh: '20% DDP 阿尔伯塔到货签收与 SN 移交',
        labelEn: '20% DDP Alberta Delivery & SN Handover',
        amount: '$57,000 CAD',
      },
    ];

    return (
      <div data-testid="trade-dealer-isolated-view">
        <PageHeader
          eyebrow={
            isZh
              ? `经销商下游采购门户 · 双盲代理隔离生效 · 唯一供货方：${tenant.nameZh}`
              : `Downstream Dealer Trade Portal · Double-Blind Active · Sole Supplier: ${tenant.nameEn}`
          }
          title={
            isZh
              ? `${tenant.nameZh} 经销采购与发运门户（${persona.code}）`
              : `${tenant.nameEn} Dealer Procurement & Delivery Portal (${persona.code})`
          }
          description={
            isZh
              ? `您当前以「${persona.roleZh}」视角访问。系统已按双盲隔离策略（mask_upstream_to_downstream = true）隐藏全部上游制造工厂与出厂成本，仅展示「${tenant.nameZh}」供货目录与 CAD 经销报价。`
              : `Viewing as "${persona.roleEn}". Double-blind isolation (mask_upstream_to_downstream = true) hides all upstream factories and factory costs, showing only "${tenant.nameEn}" SKUs and CAD dealer quotes.`
          }
          actions={
            <Badge tone="moss">
              <Lock className="h-3 w-3" />
              {isZh ? `唯一供货方：${tenant.nameZh}` : `Sole Supplier: ${tenant.nameEn}`}
            </Badge>
          }
        />

        <div className="mb-4 flex items-center gap-2 rounded-[8px] border border-emerald-600/35 bg-emerald-600/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            {isZh
              ? `双盲代理隔离生效 · 上游制造工厂与出厂底价已屏蔽 · 当前唯一供货方：${tenant.nameZh}`
              : `Double-Blind Agency Isolation Active · Upstream factories & factory costs masked · Sole Supplier: ${tenant.nameEn}`}
          </span>
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          {(
            [
              { id: 'catalog', icon: Package, zh: '1. 供货产品目录', en: '1. Supplier Catalog' },
              { id: 'rfq', icon: FileText, zh: '2. 我的询价与报价', en: '2. My RFQ & Quote' },
              { id: 'orders', icon: DollarSign, zh: '3. 经销订单与付款节点', en: '3. Dealer Order Milestones' },
              { id: 'logistics', icon: Ship, zh: '4. DDP 到货预告与 SN 移交', en: '4. DDP Delivery & SN Handover' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`trade-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-[6px] border px-3.5 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'border-ink bg-ink text-white dark:border-amber-signal dark:bg-amber-signal'
                    : 'border-hairline bg-white text-ink hover:bg-paper dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {isZh ? tab.zh : tab.en}
              </button>
            );
          })}
        </div>

        {activeTab === 'catalog' && (
          <Card data-testid="trade-panel-catalog">
            <CardHeader className="pb-3">
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh ? `${tenant.nameZh} 授权供货目录（CAD 经销价）` : `${tenant.nameEn} Authorized Dealer Catalog (CAD)`}
              </h2>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-hairline font-mono text-[10px] uppercase text-slate-muted dark:border-zinc-800">
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">{isZh ? '产品名称' : 'Product'}</th>
                    <th className="py-2 pr-3">{isZh ? '供货主体' : 'Supplier'}</th>
                    <th className="py-2 pr-3">{isZh ? '经销报价 (CAD)' : 'Dealer Quote (CAD)'}</th>
                    <th className="py-2">{isZh ? '预计交期' : 'Lead Time'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline dark:divide-zinc-800">
                  {catalogItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-slate-muted">
                        {isZh ? '当前租户暂无已上架供货产品' : 'No supplier catalog items for this tenant'}
                      </td>
                    </tr>
                  ) : (
                    catalogItems.map((item) => (
                      <tr key={item.sku}>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-ink dark:text-zinc-100">{item.sku}</td>
                        <td className="py-2.5 pr-3 font-medium text-ink dark:text-zinc-200">{isZh ? item.nameZh : item.nameEn}</td>
                        <td className="py-2.5 pr-3 text-slate-muted">{isZh ? tenant.nameZh : tenant.nameEn}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">{item.dealerQuoteCad ?? '—'}</td>
                        <td className="py-2.5 font-mono text-slate-muted">{item.leadTime}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {activeTab === 'rfq' && (
          <Card data-testid="trade-panel-rfq" className="p-5">
            <Badge tone="neutral">{isZh ? '我的询价单 · RFQ-CA-2026-019' : 'My RFQ · RFQ-CA-2026-019'}</Badge>
            <h3 className="mt-2 font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? `经销商A → 向 ${tenant.nameZh} 询价 10 台 LT20-LED 照明灯塔` : `Dealer A → Requests 10× LT20-LED from ${tenant.nameEn}`}
            </h3>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? `报价由 ${tenant.nameZh} 统一出具，含北美清关与 DDP 阿尔伯塔交付条款。`
                : `Quoted directly by ${tenant.nameEn} under DDP Alberta delivery terms.`}
            </p>
            <div className="mt-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {isZh ? '经销报价：10 台 × $28,500 = $285,000 CAD (DDP 阿尔伯塔)' : 'Dealer Quote: 10 × $28,500 = $285,000 CAD (DDP Alberta)'}
            </div>
          </Card>
        )}

        {activeTab === 'orders' && (
          <Card data-testid="trade-panel-orders" className="p-5">
            <h2 className="mb-3 font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? `经销采购单：SO-2026-CA-088（供货方：${tenant.nameZh}）` : `Dealer Order: SO-2026-CA-088 (Supplier: ${tenant.nameEn})`}
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              {dealerMilestones.map((m) => (
                <div
                  key={m.step}
                  className={cn(
                    'rounded-[8px] border p-3.5',
                    m.step <= 2
                      ? 'border-emerald-600/40 bg-emerald-600/5'
                      : 'border-hairline bg-paper dark:border-zinc-800 dark:bg-zinc-950',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-slate-muted">STEP 0{m.step}</span>
                    <Badge tone={m.step <= 2 ? 'moss' : 'neutral'}>
                      {m.step <= 2 ? (isZh ? '已完成' : 'DONE') : isZh ? '待触发' : 'PENDING'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-ink dark:text-zinc-100">{isZh ? m.labelZh : m.labelEn}</div>
                  <div className="mt-1 font-mono text-xs text-teal-deep dark:text-teal-300">{m.amount}</div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {activeTab === 'logistics' && (
          <Card data-testid="trade-panel-logistics" className="p-5">
            <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? 'DDP 阿尔伯塔交付预告 · 序列号台账预分配' : 'DDP Alberta Delivery ETA · Serial Pre-Allocation'}
            </h2>
            <p className="mt-1 text-xs text-slate-muted">
              {isZh
                ? `预计 2027-01-18 抵达阿尔伯塔交车大院；签收后自动将 BF-LT20-2026-9001 ~ BF-LT20-2026-9010 移交至您的在管设备台账。`
                : `Estimated Alberta yard arrival: 2027-01-18. Upon handover, BF-LT20-2026-9001..9010 will appear in your Dealer Asset Registry.`}
            </p>
          </Card>
        )}
      </div>
    );
  }

  const milestones = [
    {
      step: 1,
      labelZh: '30% 定金已付（PO-2026-CN-041）',
      labelEn: '30% Deposit Paid (PO-2026-CN-041)',
      amount: '$44,400 USD',
    },
    {
      step: 2,
      labelZh: '工厂排产与出厂前质检（原厂A）',
      labelEn: 'Factory Production & Pre-Shipment QC (OEM-A)',
      amount: 'QC PASS',
    },
    {
      step: 3,
      labelZh: '50% 装船前尾款放行（提单签发）',
      labelEn: '50% Pre-Shipment Balance (B/L Issued)',
      amount: '$74,000 USD',
    },
    {
      step: 4,
      labelZh: '20% 到港清关与关税结清（温哥华港）',
      labelEn: '20% Port Customs & Duty Cleared (Vancouver)',
      amount: '$29,600 USD',
    },
  ];

  return (
    <div data-testid="trade-upstream-page">
      <PageHeader
        eyebrow={
          isZh
            ? `Phase D 可开关扩展 · 自营双向贸易平台前半段 · 租户 ${tenant.nameZh}`
            : `Phase D Optional Module · Principal-Led Two-Way Trade · Tenant ${tenant.nameEn}`
        }
        title={
          isZh
            ? `${tenant.nameZh} 双向贸易平台（目录 · 询报价 · 订单节点 · 海运清关）`
            : `${tenant.nameEn} Two-Way Trade Hub (Catalog · RFQ · Milestones · Ocean)`
        }
        description={
          isZh
            ? `由「${tenant.nameZh}」作为自营交易主体（Principal）居中承接上游采购（PO）与下游销售（SO），非开放撮合市场；海运清关放行后自动批量生成序列号台账并接入 GPS 与质保闭环。`
            : `"${tenant.nameEn}" acts as Principal / Merchant of Record bridging back-to-back PO & SO (not an open marketplace). Cleared ocean containers auto-mint FixedAsset SN records into GPS & Warranty.`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {liveOverview && (
              <Badge tone="moss" data-testid="trade-live-overview-badge">
                {liveOverview.doubleBlindIsolated
                  ? 'PG16 · ISOLATED'
                  : liveOverview.oceanBlNo
                    ? `PG16 · ${liveOverview.oceanBlNo}`
                    : 'PG16 LIVE'}
              </Badge>
            )}
            <Badge tone="moss">
              <Lock className="h-3 w-3" />
              {isZh ? '自营交易主体 · 非撮合市场' : 'Principal-Led · Non-Marketplace'}
            </Badge>
            <Badge tone="amber">
              {isZh ? '双边价格与工厂身份隔离' : 'Bilateral Price & Factory Isolation'}
            </Badge>
          </div>
        }
      />

      {/* 4-Stage Navigation Pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            { id: 'catalog', icon: Package, zh: '1. 供应商与产品目录', en: '1. Supplier Catalog' },
            { id: 'rfq', icon: FileText, zh: '2. 双边询价与报价', en: '2. Bilateral RFQ & Quote' },
            { id: 'orders', icon: DollarSign, zh: '3. 背靠背订单与付款节点', en: '3. PO/SO & Payment Milestones' },
            { id: 'logistics', icon: Ship, zh: '4. 海运清关 → 一键入台账', en: '4. Ocean/Customs → SN Intake' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`trade-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-[6px] border px-3.5 py-2 text-xs font-medium transition-colors',
                active
                  ? 'border-ink bg-ink text-white dark:border-amber-signal dark:bg-amber-signal'
                  : 'border-hairline bg-white text-ink hover:bg-paper dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {isZh ? tab.zh : tab.en}
            </button>
          );
        })}
      </div>

      {/* Stage 1: Supplier Catalog */}
      {activeTab === 'catalog' && (
        <Card data-testid="trade-panel-catalog">
          <CardHeader className="pb-3">
            <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {isZh ? '多品类上游供应商目录（仅当前租户内部可见出厂底价）' : 'Multi-Category Supplier Catalog (FOB Cost Isolated to Tenant)'}
            </h2>
            <p className="text-[11px] text-slate-muted">
              {isZh
                ? '同一套平台平滑覆盖灯塔、UTV、叉车与轮胎；下游经销商门户仅可见本租户品牌 SKU 与下游报价。'
                : 'One catalog spans Light Towers, UTVs, Forklifts, and Tires; downstream dealers only see tenant-branded SKUs and dealer quotes.'}
            </p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-hairline font-mono text-[10px] uppercase text-slate-muted dark:border-zinc-800">
                  <th className="py-2 pr-3">SKU</th>
                  <th className="py-2 pr-3">{isZh ? '产品名称' : 'Product'}</th>
                  <th className="py-2 pr-3">{isZh ? '上游工厂（对下游屏蔽）' : 'Upstream Factory (Masked)'}</th>
                  <th className="py-2 pr-3">{isZh ? '出厂 FOB 底价' : 'Factory FOB'}</th>
                  <th className="py-2 pr-3">{isZh ? '下游经销商报价' : 'Dealer Quote'}</th>
                  <th className="py-2">{isZh ? '交期' : 'Lead Time'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline dark:divide-zinc-800">
                {catalogItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-slate-muted">
                      {isZh ? '当前租户暂无供应商产品目录数据' : 'No supplier catalog items found for this tenant'}
                    </td>
                  </tr>
                ) : (
                  catalogItems.map((item) => (
                    <tr key={item.sku}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-ink dark:text-zinc-100">
                        {item.sku}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-ink dark:text-zinc-200">
                        {isZh ? item.nameZh : item.nameEn}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-muted">
                        {isZh ? (item.factoryZh ?? '—') : (item.factoryEn ?? '—')}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-amber-700 dark:text-amber-300">
                        {item.fobUsd ?? (catalogLiveSource ? 'REDACTED' : '—')}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.dealerQuoteCad ?? '—'}
                      </td>
                      <td className="py-2.5 font-mono text-slate-muted">{item.leadTime}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Stage 2: Bilateral RFQ & Quote */}
      {activeTab === 'rfq' && (
        <Card data-testid="trade-panel-rfq" className="p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[8px] border border-hairline bg-paper p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <Badge tone="neutral">{isZh ? '下游询价单 · RFQ-CA-2026-019' : 'Downstream RFQ · RFQ-CA-2026-019'}</Badge>
              <h3 className="mt-2 font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh ? '经销商A → 询价 10 台 LT20-LED 照明灯塔' : 'Dealer A → Requests 10× LT20-LED Light Towers'}
              </h3>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? `经销商A 仅向「${tenant.nameZh}」发盘，看不到上游中国工厂身份与出厂成本。`
                  : `Dealer A submits RFQ exclusively to "${tenant.nameEn}"; upstream factory & FOB cost stay completely hidden.`}
              </p>
              <div className="mt-3 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {isZh ? '对外报价：10 台 × $28,500 = $285,000 CAD (DDP 阿尔伯塔)' : 'Quote to Dealer A: 10 × $28,500 = $285,000 CAD (DDP Alberta)'}
              </div>
            </div>

            <div className="rounded-[8px] border border-hairline bg-paper p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <Badge tone="amber">{isZh ? '上游采购询盘 · RFQ-CN-2026-019' : 'Upstream Factory Quote · RFQ-CN-2026-019'}</Badge>
              <h3 className="mt-2 font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh ? `${tenant.nameZh} → 原厂A（整机制造工厂）采购 10 台` : `${tenant.nameEn} → OEM Factory A for 10 Units`}
              </h3>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? `原厂A 仅见「${tenant.nameZh}」为买方客户，不暴露最终买家「经销商A」。`
                  : `OEM Factory A sees only "${tenant.nameEn}" as buyer; Dealer A identity is never disclosed.`}
              </p>
              <div className="mt-3 font-mono text-xs font-semibold text-amber-700 dark:text-amber-300">
                {isZh ? '上游底价：10 台 × $14,800 = $148,000 USD (FOB 青岛)' : 'Factory Cost: 10 × $14,800 = $148,000 USD (FOB Qingdao)'}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-hairline bg-paper p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
            <div className="font-mono">
              <span className="text-slate-muted">{isZh ? '汇率快照 (USD/CAD)：' : 'FX Snapshot (USD/CAD): '}</span>
              <span className={cn('font-semibold', fxShockActive ? 'text-crimson-alert' : 'text-ink dark:text-zinc-100')}>
                {fxShockActive ? '1.4900' : '1.3600'}
              </span>
              <span className="mx-2 text-slate-muted">|</span>
              <span className="text-slate-muted">{isZh ? '预估毛利率（红线 ≥15%）：' : 'Est. Margin (Floor ≥15%): '}</span>
              <span className={cn('font-semibold', fxShockActive ? 'text-crimson-alert' : 'text-emerald-700 dark:text-emerald-400')}>
                {fxShockActive ? '11.8%' : '29.4%'}
              </span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              data-testid="trade-sim-fx-shock-btn"
              onClick={() => {
                setFxShockActive((v) => {
                  const next = !v;
                  if (next) setRfqConverted(false);
                  return next;
                });
              }}
            >
              {fxShockActive
                ? isZh
                  ? '恢复正常汇率（1.36）'
                  : 'Restore Normal FX (1.36)'
                : isZh
                  ? '模拟汇率飙升（触发毛利红线阻断）'
                  : 'Simulate FX Spike (Margin Floor Gate)'}
            </Button>
          </div>

          {fxShockActive && (
            <div
              data-testid="trade-margin-breach-alert"
              className="mt-3 flex items-start gap-2 rounded-[6px] border border-crimson-alert/40 bg-crimson-alert/10 px-3 py-2 text-xs text-crimson-alert"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-mono font-semibold">MARGIN_BELOW_FLOOR (&lt; 15.0%)</span> ·{' '}
                {isZh
                  ? '当前汇率快照（fx_rate_snapshot = 1.4900）下综合毛利跌至 11.8%，低于租户毛利红线（min_gross_margin_pct = 15.00），已阻断自动生成背靠背 PO/SO，需财务/总监审批或重新向经销商报价。'
                  : 'At fx_rate_snapshot = 1.4900, gross margin drops to 11.8% (< min_gross_margin_pct 15.0%). Back-to-back PO/SO minting is blocked pending Finance/Director override or re-quote.'}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="primary"
              data-testid="trade-convert-rfq-btn"
              disabled={fxShockActive}
              onClick={() => {
                void fieldtwinApi
                  .convertTradeRfq({ fxShockActive }, { tenantId: tenant.id, personaId: persona.id })
                  .then((res) => {
                    if (res.ok) setRfqConverted(true);
                  });
              }}
            >
              <Layers className="h-4 w-4" />
              {fxShockActive
                ? isZh
                  ? '毛利低于红线（已阻断生成）'
                  : 'Blocked (Margin Below Floor)'
                : rfqConverted
                  ? isZh
                    ? '已生成背靠背自营订单（PO + SO）'
                    : 'Back-to-Back PO + SO Created'
                  : isZh
                    ? '确认双边报价并生成背靠背 PO / SO'
                    : 'Approve & Mint Back-to-Back PO / SO'}
            </Button>
            {rfqConverted && (
              <Badge tone="moss">
                <CheckCircle2 className="h-3.5 w-3.5" />
                PO-2026-CN-041 ↔ SO-2026-CA-088 LINKED
              </Badge>
            )}
          </div>
        </Card>
      )}

      {/* Stage 3: Back-to-Back PO/SO & Payment Milestones */}
      {activeTab === 'orders' && (
        <Card data-testid="trade-panel-orders" className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                {isZh
                  ? `背靠背订单：PO-2026-CN-041（${tenant.nameZh} → 原厂A）↔ SO-2026-CA-088（经销商A → ${tenant.nameZh}）`
                  : `Back-to-Back Pair: PO-2026-CN-041 (${tenant.nameEn} → OEM-A) ↔ SO-2026-CA-088 (Dealer A → ${tenant.nameEn})`}
              </h2>
              <p className="text-[11px] text-slate-muted">
                {isZh ? '按里程碑推进工厂付款与下游收款节点（order_payment_milestones）。' : 'Advance milestone payments & factory QC gates (order_payment_milestones).'}
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              data-testid="trade-advance-milestone-btn"
              disabled={milestoneStep >= 4}
              onClick={() => {
                const nextStep = Math.min(4, milestoneStep + 1);
                void fieldtwinApi
                  .advanceTradeMilestone(nextStep, { tenantId: tenant.id, personaId: persona.id })
                  .then((res) => {
                    if (res.ok) setMilestoneStep(nextStep);
                  });
              }}
            >
              {milestoneStep >= 4
                ? isZh
                  ? '全部付款节点已结清'
                  : 'All Milestones Settled'
                : isZh
                  ? `推进至节点 ${milestoneStep + 1}/4`
                  : `Advance to Milestone ${milestoneStep + 1}/4`}
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            {milestones.map((m) => {
              const done = m.step <= milestoneStep;
              return (
                <div
                  key={m.step}
                  className={cn(
                    'rounded-[8px] border p-3.5',
                    done
                      ? 'border-emerald-600/40 bg-emerald-600/5'
                      : 'border-hairline bg-paper dark:border-zinc-800 dark:bg-zinc-950',
                  )}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-slate-muted">STEP 0{m.step}</span>
                    <Badge tone={done ? 'moss' : 'neutral'}>
                      {done ? (isZh ? '已完成' : 'DONE') : isZh ? '待触发' : 'PENDING'}
                    </Badge>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-ink dark:text-zinc-100">
                    {isZh ? m.labelZh : m.labelEn}
                  </div>
                  <div className="mt-1 font-mono text-xs text-teal-deep dark:text-teal-300">
                    {m.amount}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Third-Person Trade Orders + M:N trade_order_links Topology */}
          <div
            className="mt-5 rounded-[8px] border border-hairline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
            data-testid="trade-order-links-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xs font-semibold text-ink dark:text-zinc-100">
                    {isZh
                      ? '第三人称对称贸易订单与多对多关联（trade_orders + trade_order_links）'
                      : 'Third-Person Symmetric Trade Orders & M:N Links (trade_orders + trade_order_links)'}
                  </span>
                  <Badge tone="amber" data-testid="trade-order-link-badge">
                    {orderLinkType}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-slate-muted">
                  {isZh
                    ? '每张订单仅记录 buyer_party_id 与 seller_party_id（无“我方”视角硬编码），通过 trade_order_links 支持 1:1 背靠背、1:N 拆单、N:1 集采拼单与直发。'
                    : 'Every order records symmetric buyer_party_id and seller_party_id (no first-person hardcoding); trade_order_links supports 1:1 back-to-back, 1:N split, N:1 consolidated sourcing, and dropship.'}
                </p>
              </div>
              <div className="inline-flex flex-wrap rounded-[6px] border border-hairline bg-paper p-0.5 font-mono text-[10px] dark:border-zinc-700 dark:bg-zinc-950">
                {(
                  [
                    { id: 'BACK_TO_BACK', zh: '1:1 背靠背', en: '1:1 Back-to-Back' },
                    { id: 'SPLIT_ALLOCATION', zh: '1:N 拆单分配', en: '1:N Split Alloc' },
                    { id: 'CONSOLIDATED_SOURCING', zh: 'N:1 集采拼单', en: 'N:1 Consolidated' },
                    { id: 'DROPSHIP', zh: '厂直发 Dropship', en: 'Dropship' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={`trade-link-mode-${mode.id.toLowerCase()}`}
                    onClick={() => {
                      void fieldtwinApi
                        .setTradeOrderLinkMode(mode.id, { tenantId: tenant.id, personaId: persona.id })
                        .then((res) => {
                          if (res.ok && res.data?.activeLinkType) {
                            setOrderLinkType(res.data.activeLinkType);
                          }
                        });
                    }}
                    className={cn(
                      'rounded-[4px] px-2 py-1 font-medium transition-colors',
                      orderLinkType === mode.id
                        ? 'bg-rail text-white'
                        : 'text-slate-muted hover:text-ink dark:hover:text-zinc-200',
                    )}
                  >
                    {isZh ? mode.zh : mode.en}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[10px] text-ink dark:text-zinc-200 md:grid-cols-3">
              <div className="rounded-[6px] border border-hairline bg-paper px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
                {orderLinkType === 'BACK_TO_BACK'
                  ? 'PO-2026-CN-041 (buyer=Tenant, seller=OEM-A, qty=4) ↔ SO-2026-CA-088 (buyer=Dealer-A, seller=Tenant, qty=4)'
                  : orderLinkType === 'SPLIT_ALLOCATION'
                    ? 'PO-2026-CN-041 (qty=4) → SO-2026-CA-088 (Dealer-A, allocated_qty=2) + SO-2026-CA-091 (Dealer-B, allocated_qty=2)'
                    : orderLinkType === 'CONSOLIDATED_SOURCING'
                      ? 'PO-2026-CN-041 (OEM-A, qty=2) + PO-2026-CN-042 (OEM-B, qty=2) → SO-2026-CA-088 (Dealer-A, allocated_qty=4)'
                      : 'PO-2026-CN-041 (OEM-A direct ship-to Dealer-A site) · link_type=DROPSHIP · intermediate_warehouse=NONE'}
              </div>
              <div className="rounded-[6px] border border-hairline bg-paper px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
                {isZh
                  ? `关联约束：chk_trade_order_distinct_parties + uq_trade_order_links_pair (${orderLinkType})`
                  : `Constraints: chk_trade_order_distinct_parties + uq_trade_order_links_pair (${orderLinkType})`}
              </div>
              <div className="rounded-[6px] border border-hairline bg-paper px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
                {isZh
                  ? '隐私隔离：上游采购价仅对 buyer_party/tenant 内部可见，下游仅见自身订单行'
                  : 'Privacy: upstream purchase cost visible only to buyer/tenant; downstream sees only its own order lines'}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Stage 4: Ocean & Customs → Auto Intake to FixedAsset SN Registry */}
      {activeTab === 'logistics' && (
        <Card data-testid="trade-panel-logistics" className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Anchor className="h-4 w-4 text-teal-deep" />
                <h2 className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {isZh
                    ? '海运提单 BL-2026-88412 · 集装箱 MSCU-774120-9（青岛港 → 温哥华港）'
                    : 'Ocean B/L BL-2026-88412 · Container MSCU-774120-9 (Qingdao → Vancouver)'}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-muted">
                {isZh
                  ? '集装箱清关放行后，系统一键将 10 台 LT20-LED 照明灯塔自动写入设备序列号台账（fixed_assets），绑定租户 GPS 终端并无缝进入售后与质保周期。'
                  : 'Once customs clears, 1-click intake mints 10 LT20-LED serial numbers into fixed_assets, binds tenant GPS trackers, and enters the warranty & service lifecycle.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                data-testid="trade-sim-customs-hold-btn"
                onClick={() => {
                  if (!customsHoldActive) {
                    setCustomsHoldActive(true);
                    setIntakedToAssets(false);
                  } else {
                    void fieldtwinApi
                      .clearTradeCustoms({ tenantId: tenant.id, personaId: persona.id })
                      .then((res) => {
                        if (res.ok) setCustomsHoldActive(false);
                      });
                  }
                }}
              >
                {customsHoldActive
                  ? isZh
                    ? '解除海关查验扣留'
                    : 'Release Customs Hold'
                  : isZh
                    ? '模拟海关查验扣留（CUSTOMS_HOLD）'
                    : 'Simulate Customs Hold (CUSTOMS_HOLD)'}
              </Button>
              <Button
                variant="primary"
                data-testid="trade-intake-assets-btn"
                disabled={customsHoldActive}
                onClick={async () => {
                  const ctx = { tenantId: tenant.id, personaId: persona.id };
                  const clearRes = await fieldtwinApi.clearTradeCustoms(ctx);
                  if (!clearRes.ok) return;
                  const intakeRes = await fieldtwinApi.completeTradeIntake(true, ctx);
                  if (intakeRes.ok) setIntakedToAssets(true);
                }}
              >
                <Ship className="h-4 w-4" />
                {customsHoldActive
                  ? isZh
                    ? '海关查验扣留中（禁止入账）'
                    : 'Customs Hold (Intake Blocked)'
                  : intakedToAssets
                    ? isZh
                      ? '已入库并生成 10 台 SN 台账'
                      : '10 SN Assets Minted'
                    : isZh
                      ? '清关放行并一键生成 SN 台账'
                      : 'Clear Customs & Mint SN Registry'}
              </Button>
              <Button
                variant="amber"
                data-testid="trade-dispatch-dealer-btn"
                disabled={customsHoldActive || dispatchingDealer}
                onClick={async () => {
                  setDispatchingDealer(true);
                  setDealerDispatchError(null);
                  const res = await fieldtwinApi.dispatchWholeGoodsToDealer(
                    { dealerCode: 'DLR-001', quantity: 4 },
                    { tenantId: tenant.id, personaId: persona.id },
                  );
                  setDispatchingDealer(false);
                  if (res.ok && res.data?.shipmentId) {
                    setDealerDispatchResult({
                      shipmentId: res.data.shipmentId,
                      dealerCode: res.data.dealerCode ?? 'DLR-001',
                      quantity: res.data.quantity ?? 4,
                    });
                  } else {
                    setDealerDispatchResult(null);
                    setDealerDispatchError(
                      `${res.error?.errorCode ?? `HTTP_${res.status}`}: ${res.error?.message ?? 'Dealer dispatch blocked'}`,
                    );
                  }
                }}
              >
                <Package className="h-4 w-4" />
                {dispatchingDealer
                  ? isZh
                    ? '发运校验中…'
                    : 'Dispatching…'
                  : isZh
                    ? '发运整机至经销商 (DLR-001)'
                    : 'Dispatch Whole Goods to Dealer (DLR-001)'}
              </Button>
              <Link to="/telemetry">
                <Button variant="secondary">
                  {isZh ? '查看 GPS 与台账' : 'Open GPS & Registry'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          {customsHoldActive && (
            <div
              data-testid="trade-customs-hold-alert"
              className="mt-4 flex items-start gap-2 rounded-[8px] border border-crimson-alert/40 bg-crimson-alert/10 p-3.5 text-xs text-crimson-alert"
            >
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-mono font-semibold">CUSTOMS_HOLD · INTAKE BLOCKED</span> ·{' '}
                {isZh
                  ? '集装箱 MSCU-774120-9 当前处于温哥华港海关查验状态（ocean_shipments.customs_status_id = CUSTOMS_HOLD），系统已禁止生成 fixed_assets 序列号台账及绑定 GPS 终端，防止未清关资产提前流入下游可售库存。'
                  : 'Container MSCU-774120-9 is under CBSA inspection (ocean_shipments.customs_status_id = CUSTOMS_HOLD). Minting fixed_assets SNs and binding GPS trackers is hard-blocked until customs release.'}
              </div>
            </div>
          )}

          {dealerDispatchError && (
            <div
              data-testid="trade-dispatch-error-alert"
              className="mt-4 flex items-start gap-2 rounded-[8px] border border-crimson-alert/40 bg-crimson-alert/10 p-3.5 text-xs text-crimson-alert"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-mono font-semibold">{dealerDispatchError}</span>
              </div>
            </div>
          )}

          {dealerDispatchResult && (
            <div
              data-testid="trade-dispatch-confirmed"
              className="mt-4 rounded-[8px] border border-emerald-600/35 bg-emerald-600/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-300"
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                {isZh
                  ? `整机已发运并写入 PG16 shipments（${dealerDispatchResult.shipmentId}）：向 ${dealerDispatchResult.dealerCode} 发运 ${dealerDispatchResult.quantity} 台整机，同步记录发运通知事件。`
                  : `Whole-Goods Dispatch Persisted to PG16 shipments (${dealerDispatchResult.shipmentId}): Dispatched ${dealerDispatchResult.quantity} units to ${dealerDispatchResult.dealerCode} with audit communication event.`}
              </div>
            </div>
          )}

          {intakedToAssets && (
            <div
              data-testid="trade-intake-confirmed"
              className="mt-4 rounded-[8px] border border-emerald-600/35 bg-emerald-600/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-300"
            >
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                {isZh
                  ? `海运清关入库闭环完成：已写入 fixed_assets（BF-LT20-2026-9001 ~ BF-LT20-2026-9010），GPS 账号归属 ${tenant.nameZh}，自动接入质保与经销商门户！`
                  : `Customs Intake Complete: Minted BF-LT20-2026-9001..9010 into fixed_assets with GPS owned by ${tenant.nameEn}, ready for Telemetry & Warranty!`}
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
