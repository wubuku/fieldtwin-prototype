import * as React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Compass,
  ShieldCheck,
  BarChart3,
  Radio,
  MapPin,
  Languages,
  Users,
  FileSpreadsheet,
  Wrench,
  Smartphone,
  Lock,
  Database,
  Layers,
  Gauge,
  Ship,
  Factory,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import { useTenantModule } from '@/context/TenantModuleContext';

export interface SidebarRailProps {
  readonly className?: string;
}

interface NavEntry {
  readonly to: string;
  readonly label: string;
  readonly sublabel: string;
  readonly icon: React.ComponentType<{ className?: string }>;
  readonly badge?: string;
}

export const SidebarRail: React.FC<SidebarRailProps> = ({ className }) => {
  const location = useLocation();
  const { locale, setLocale, t } = useLocale();
  const { persona } = usePersona();
  const { tenant, modules } = useTenantModule();
  const isZh = locale === 'zh';

  const telemetryEntry: NavEntry = {
    to: '/telemetry',
    label: isZh ? '设备台账与 GPS 监控' : 'SN Registry & GPS',
    sublabel: modules.gpsTelemetry
      ? isZh
        ? '位置 / 小时表 / DTC 报警'
        : 'Location / Hours / DTC'
      : isZh
        ? '纯序列号台账（无电品类）'
        : 'SN Registry Only (No GPS)',
    icon: Gauge,
    badge: modules.gpsTelemetry ? '2' : undefined,
  };

  const tradeEntry: NavEntry = {
    to: '/trade',
    label: isZh ? '双向贸易前半段' : 'Two-Way Trade Hub',
    sublabel: isZh ? '目录 / 询报价 / 海运清关' : 'Catalog / RFQ / Ocean',
    icon: Ship,
  };

  const navItems: readonly NavEntry[] = React.useMemo(() => {
    const list: NavEntry[] = [];
    switch (persona.id) {
      case 'p1':
        list.push(telemetryEntry);
        if (modules.parts3dTwin) {
          list.push({ to: '/', label: t.nav.commandOverview, sublabel: t.nav.commandSub, icon: Compass });
        }
        list.push({ to: '/warranty', label: t.nav.warrantyWorkbench, sublabel: t.nav.warrantySub, icon: ShieldCheck, badge: '1' });
        if (modules.rebateQuota) {
          list.push({ to: '/rebates', label: t.nav.rebatesQuota, sublabel: t.nav.rebatesSub, icon: BarChart3 });
        }
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'p2':
        list.push({ to: '/role/channel', label: isZh ? '渠道配额预警' : 'Channel Watchlist', sublabel: isZh ? 'AB/BC/SK 管辖区' : 'AB/BC/SK Dealers', icon: Users, badge: '2' });
        list.push(telemetryEntry);
        if (modules.rebateQuota) {
          list.push({ to: '/rebates', label: t.nav.rebatesQuota, sublabel: t.nav.rebatesSub, icon: BarChart3 });
        }
        if (modules.tradeUpstream) list.push(tradeEntry);
        if (modules.parts3dTwin) {
          list.push({ to: '/', label: t.nav.commandOverview, sublabel: t.nav.commandSub, icon: Compass });
        }
        return list;
      case 'p3':
        list.push({ to: '/role/finance', label: isZh ? '结算账本与 ERP' : 'Settlement Ledger', sublabel: isZh ? '贷项/借项/应计' : 'Credit/Debit/Accrual', icon: FileSpreadsheet, badge: '1' });
        if (modules.rebateQuota) {
          list.push({ to: '/rebates', label: t.nav.rebatesQuota, sublabel: t.nav.rebatesSub, icon: BarChart3 });
        }
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'p4':
        list.push({ to: '/role/engineering', label: isZh ? '产品 BOM 与 SRT 基线' : 'Product BOM & SRT', sublabel: isZh ? 'L0→L3 时态渐进演进' : 'L0→L3 Temporal BOM', icon: Layers });
        list.push(telemetryEntry);
        if (modules.parts3dTwin) {
          list.push({ to: '/', label: t.nav.commandOverview, sublabel: t.nav.commandSub, icon: Compass });
        }
        return list;
      case 'p5':
        list.push({ to: '/role/dealer-service', label: isZh ? '本店索赔与 RMA' : 'Claims & RMA', sublabel: isZh ? '仅经销商A 可见 (DLR-001)' : 'Dealer A Only (DLR-001)', icon: Wrench, badge: '2' });
        list.push(telemetryEntry);
        list.push({ to: '/warranty', label: isZh ? '工单 #0891 详情' : 'Claim #0891', sublabel: isZh ? '查看核定依据' : 'View Breakdown', icon: ShieldCheck });
        return list;
      case 'p6':
        return [
          { to: '/role/field-mobile', label: isZh ? '移动端离线采集' : 'Mobile Offline App', sublabel: isZh ? '工地-14B · -28°C' : 'Site-14B · -28°C', icon: Smartphone, badge: '3' },
        ];
      case 'p7':
        list.push({ to: '/role/dealer-exec', label: isZh ? '本公司返利简报' : 'Executive Brief', sublabel: isZh ? '经销商A 年度配额' : 'Dealer A Quota', icon: Compass });
        list.push(telemetryEntry);
        if (modules.rebateQuota) {
          list.push({ to: '/rebates', label: t.nav.rebatesQuota, sublabel: t.nav.rebatesSub, icon: BarChart3 });
        }
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'p10':
        list.push({ to: '/role/director', label: isZh ? '四眼复核审批' : '2nd Sign-Off Queue', sublabel: isZh ? '超 $250 CAD 特批' : 'Overrides > $250', icon: ShieldCheck, badge: '1' });
        list.push(telemetryEntry);
        list.push({ to: '/warranty', label: t.nav.warrantyWorkbench, sublabel: t.nav.warrantySub, icon: Compass });
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'p11':
        return [
          { to: '/role/rma-inspector', label: isZh ? 'RMA 旧件质检' : 'RMA Core Dock', sublabel: isZh ? '四态验真与扣回' : '4-State Inspect & Clawback', icon: Wrench, badge: '2' },
          { to: '/warranty', label: isZh ? '关联理赔 #0891' : 'Linked Claim #0891', sublabel: isZh ? '查看返厂清单' : 'View Part Lines', icon: ShieldCheck },
        ];
      case 'p12':
        list.push({ to: '/role/dealer-finance', label: isZh ? '财务对账与备件' : 'AR & Parts Stock', sublabel: isZh ? '最低库存 $75K' : 'Min Stock $75K', icon: FileSpreadsheet });
        list.push(telemetryEntry);
        if (modules.rebateQuota) {
          list.push({ to: '/rebates', label: t.nav.rebatesQuota, sublabel: t.nav.rebatesSub, icon: BarChart3 });
        }
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'oem_a':
        return [
          { to: '/role/oem-factory', label: isZh ? '原厂A 双盲质保台' : 'OEM A Warranty Desk', sublabel: isZh ? `仅见 ${tenant.nameZh} + 编号` : `${tenant.nameEn} + Aliases Only`, icon: Factory, badge: '1' },
          { to: '/telemetry', label: isZh ? '脱敏小时表与故障码' : 'Sanitized Hours & DTC', sublabel: isZh ? 'GPS 位置硬屏蔽' : 'GPS Location Blocked', icon: Lock },
        ];
      case 'p8':
        return [
          { to: '/role/oem-subrogation', label: isZh ? '原厂B 追偿证据包' : 'OEM B Subrogation', sublabel: isZh ? '原厂B 双盲只读授权' : 'OEM B Double-Blind RO', icon: Lock, badge: '1' },
          { to: '/telemetry', label: isZh ? '脱敏小时表与故障码' : 'Sanitized Hours & DTC', sublabel: isZh ? 'GPS 位置硬屏蔽' : 'GPS Location Blocked', icon: Gauge },
        ];
      case 'eu':
        return [
          { to: '/role/end-user-qr', label: isZh ? '扫码查保与报修' : 'QR Warranty Guest', sublabel: isZh ? '免登录 H5 入口' : 'No-Login H5', icon: Smartphone },
        ];
      case 'agt':
        return [
          { to: '/role/system-agent', label: isZh ? 'AI 预审流水线' : 'Agent Pipeline Log', sublabel: isZh ? 'OCR / 规则草稿' : 'OCR / Rule Drafts', icon: Layers },
        ];
      case 'p9':
        list.push({ to: '/role/it-admin', label: isZh ? '租户 RLS 与代理隔离' : 'RLS & Agency Isolation', sublabel: isZh ? '模块开关 / 身份屏蔽' : 'Modules / Masking', icon: Database });
        list.push(telemetryEntry);
        if (modules.tradeUpstream) list.push(tradeEntry);
        return list;
      case 'ops':
        return [
          { to: '/role/platform-ops', label: isZh ? 'SaaS 平台运维台' : 'Platform Ops Plane', sublabel: isZh ? '跨租户工单授权' : 'Ticket-Scoped Ops', icon: Lock },
        ];
      default:
        return [];
    }
  }, [persona.id, isZh, t, modules, tenant.nameZh, tenant.nameEn]);

  return (
    <aside
      className={cn(
        'flex w-full flex-col justify-between border-b border-zinc-800 bg-rail text-zinc-100 lg:min-h-[100dvh] lg:w-[236px] lg:shrink-0 lg:border-b-0 lg:border-r',
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between border-b border-zinc-800/90 px-5 py-5">
          <Link
            to={persona.defaultRoute}
            className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[6px] bg-amber-signal font-display text-sm font-bold text-white transition-transform duration-150 group-hover:scale-[1.03]">
              FT
            </span>
            <div className="leading-tight">
              <span className="block font-display text-[17px] font-semibold tracking-tight text-white">
                FieldTwin
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                {isZh ? `${tenant.nameZh} · SaaS` : `${tenant.nameEn} · SaaS`}
              </span>
            </div>
          </Link>
        </div>

        {/* Language Switcher EN / 中文 */}
        <div className="border-b border-zinc-800/70 px-5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <Languages className="h-3.5 w-3.5 text-amber-signal" />
              i18n
            </span>
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex rounded-[5px] border border-zinc-800 bg-zinc-900 p-0.5 font-mono text-[10px]"
            >
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={cn(
                  'rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                  locale === 'en'
                    ? 'bg-amber-signal text-white'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLocale('zh')}
                className={cn(
                  'rounded-[4px] px-2 py-0.5 font-medium transition-colors',
                  locale === 'zh'
                    ? 'bg-amber-signal text-white'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                ZH
              </button>
            </div>
          </div>
        </div>

        <div className="border-b border-zinc-800/70 px-5 py-3.5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span className={cn('h-2 w-2 rounded-full', persona.dotClass)} />
            <span>{isZh ? persona.scopeTagZh : persona.scopeTagEn}</span>
          </div>
          <p className="mt-1 truncate text-xs font-medium text-zinc-100">
            {persona.orgGroup === 'oem'
              ? isZh
                ? `${tenant.nameZh}（当前租户）`
                : `${tenant.nameEn} (Active Tenant)`
              : isZh
                ? persona.orgLabelZh
                : persona.orgLabelEn}
          </p>
          <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-zinc-400">
            <MapPin className="h-3 w-3 shrink-0 text-amber-signal" />
            <span className="truncate">{isZh ? persona.portalZh : persona.portalEn}</span>
          </p>
        </div>

        <nav
          aria-label="Primary Navigation"
          className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:space-y-1 lg:overflow-visible"
        >
          {navItems.map((item) => {
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'group relative flex shrink-0 items-center justify-between rounded-[6px] px-3 py-2.5 transition-colors duration-150',
                  isActive
                    ? 'bg-zinc-800/90 text-white'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100',
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-amber-signal"
                  />
                )}
                <div className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive
                        ? 'text-amber-signal'
                        : 'text-zinc-500 group-hover:text-zinc-300',
                    )}
                  />
                  <div>
                    <div className="text-[13px] font-medium leading-none">
                      {item.label}
                    </div>
                    <div className="mt-1 hidden font-mono text-[10px] text-zinc-500 lg:block">
                      {item.sublabel}
                    </div>
                  </div>
                </div>
                {item.badge && (
                  <span className="ml-2 rounded-[4px] bg-amber-signal/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="hidden border-t border-zinc-800/90 p-4 lg:block">
        <div className="mb-3 flex items-center justify-between rounded-[6px] bg-zinc-900/90 px-3 py-2 font-mono text-[11px]">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Radio className="h-3.5 w-3.5 text-green-400" />
            {t.nav.ruleEngine}
          </span>
          <span className="text-green-400">{t.nav.ruleEngineStatus}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 font-display text-xs font-semibold text-zinc-100">
            {persona.initials}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-zinc-100">
              {persona.name}
            </div>
            <div className={cn('truncate text-[11px]', persona.accentClass)}>
              {persona.code} · {isZh ? persona.roleZh : persona.roleEn}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
