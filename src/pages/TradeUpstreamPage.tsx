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
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';
import { useTenantModule } from '@/context/TenantModuleContext';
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
  const { tenant } = useTenantModule();

  const [activeTab, setActiveTab] = React.useState<TradeTab>('catalog');
  const [rfqConverted, setRfqConverted] = React.useState(false);
  const [milestoneStep, setMilestoneStep] = React.useState<number>(2); // 1=Deposit, 2=Production, 3=Pre-Ship, 4=Customs
  const [intakedToAssets, setIntakedToAssets] = React.useState(false);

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
                {SUPPLIER_CATALOG.map((item) => (
                  <tr key={item.sku}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-ink dark:text-zinc-100">
                      {item.sku}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-ink dark:text-zinc-200">
                      {isZh ? item.nameZh : item.nameEn}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-muted">
                      {isZh ? item.factoryZh : item.factoryEn}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-amber-700 dark:text-amber-300">
                      {item.fobUsd}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {item.dealerQuoteCad}
                    </td>
                    <td className="py-2.5 font-mono text-slate-muted">{item.leadTime}</td>
                  </tr>
                ))}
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="primary"
              data-testid="trade-convert-rfq-btn"
              onClick={() => setRfqConverted(true)}
            >
              <Layers className="h-4 w-4" />
              {rfqConverted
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
              onClick={() => setMilestoneStep((s) => Math.min(4, s + 1))}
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
                variant="primary"
                data-testid="trade-intake-assets-btn"
                onClick={() => setIntakedToAssets(true)}
              >
                <Ship className="h-4 w-4" />
                {intakedToAssets
                  ? isZh
                    ? '已入库并生成 10 台 SN 台账'
                    : '10 SN Assets Minted'
                  : isZh
                    ? '清关放行并一键生成 SN 台账'
                    : 'Clear Customs & Mint SN Registry'}
              </Button>
              <Link to="/telemetry">
                <Button variant="secondary">
                  {isZh ? '查看 GPS 与台账' : 'Open GPS & Registry'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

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
