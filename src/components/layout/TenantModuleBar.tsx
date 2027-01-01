import * as React from 'react';
import { Building2, SlidersHorizontal, ShieldAlert, Check, Layers } from 'lucide-react';
import { useLocale } from '@/i18n/LocaleContext';
import {
  PRODUCT_PRESETS,
  useTenantModule,
  type ModuleFlags,
} from '@/context/TenantModuleContext';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const MODULE_ITEMS: readonly {
  readonly key: keyof ModuleFlags;
  readonly labelZh: string;
  readonly labelEn: string;
  readonly tier: 'core' | 'ext' | 'trade';
}[] = [
  { key: 'gpsTelemetry', labelZh: 'GPS 定位与小时表', labelEn: 'GPS & Hour-Meter', tier: 'core' },
  { key: 'pdiCommissioning', labelZh: '交车验收 PDI', labelEn: 'PDI Handover', tier: 'ext' },
  { key: 'mobileOffline', labelZh: '技师离线 App', labelEn: 'Field Offline App', tier: 'ext' },
  { key: 'parts3dTwin', labelZh: '3D 爆炸图选件', labelEn: '3D Parts Twin', tier: 'ext' },
  { key: 'rmaInspection', labelZh: 'RMA 旧件验真', labelEn: 'RMA Inspection', tier: 'ext' },
  { key: 'rebateQuota', labelZh: '返利与配额', labelEn: 'Rebates & Quota', tier: 'ext' },
  { key: 'oemSubrogation', labelZh: '配套原厂追偿', labelEn: 'OEM Subrogation', tier: 'ext' },
  { key: 'erpIntegration', labelZh: 'ERP 财务对接', labelEn: 'ERP Integration', tier: 'ext' },
  { key: 'tradeUpstream', labelZh: '双向贸易前半段', labelEn: 'Trade Upstream', tier: 'trade' },
];

export const TenantModuleBar: React.FC = () => {
  const { locale } = useLocale();
  const isZh = locale === 'zh';
  const {
    tenant,
    tenants,
    setTenantId,
    presetId,
    applyPreset,
    modules,
    toggleModule,
    maskingPolicy,
    backendHealth,
    backendOnline,
  } = useTenantModule();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const enabledExtCount = MODULE_ITEMS.filter((m) => modules[m.key]).length;
  const activePreset = PRODUCT_PRESETS.find((p) => p.id === presetId) ?? PRODUCT_PRESETS[3];

  return (
    <div
      data-testid="tenant-module-bar"
      className="mb-3 rounded-[8px] border border-hairline bg-white/95 px-3.5 py-2.5 shadow-subtle dark:border-zinc-800 dark:bg-zinc-900/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Multi-Tenant Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-muted">
            <Building2 className="h-3.5 w-3.5 text-amber-signal" />
            {isZh ? '多租户 SaaS' : 'Multi-Tenant SaaS'}
          </span>
          <div
            role="group"
            aria-label={isZh ? '租户切换器' : 'Tenant switcher'}
            className="inline-flex flex-wrap items-center gap-1 rounded-[6px] border border-hairline bg-paper p-0.5 dark:border-zinc-700 dark:bg-zinc-950"
          >
            {tenants.map((item) => {
              const active = item.id === tenant.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`tenant-switch-${item.id}`}
                  onClick={() => setTenantId(item.id)}
                  className={cn(
                    'rounded-[5px] px-2.5 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-ink text-white dark:bg-amber-signal dark:text-white'
                      : 'text-slate-muted hover:text-ink dark:hover:text-zinc-100',
                  )}
                >
                  {isZh ? item.nameZh : item.nameEn}
                </button>
              );
            })}
          </div>
          <Badge tone={tenant.businessMode === 'MASTER_DISTRIBUTOR' ? 'amber' : 'moss'}>
            <ShieldAlert className="h-3 w-3" />
            {isZh ? tenant.modeLabelZh : tenant.modeLabelEn}
          </Badge>
          {maskingPolicy.maskDownstreamToUpstream && (
            <Badge tone="neutral">
              {isZh ? '双盲隔离 ON · 上游屏蔽位置/真名' : 'Double-Blind ON · GPS/ID Masked'}
            </Badge>
          )}
          <Badge
            tone={backendOnline ? 'moss' : 'neutral'}
            data-testid="backend-status-badge"
          >
            {backendOnline
              ? `API: LIVE · ${backendHealth?.dbEngine === 'POSTGRESQL_16' ? 'PostgreSQL 16' : 'Spring Boot JPA'}`
              : isZh
                ? 'API: 离线降级 (Mock)'
                : 'API: Offline Fallback'}
          </Badge>
        </div>

        {/* Right: Product-Line Preset Quick Switcher + Custom Toggle Drawer */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="hidden items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-muted xl:inline-flex">
            <Layers className="h-3 w-3 text-teal-deep" />
            {isZh ? '业务预设' : 'Profile'}
          </span>
          {PRODUCT_PRESETS.map((preset) => {
            const active = preset.id === presetId;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`preset-btn-${preset.id}`}
                onClick={() => applyPreset(preset.id)}
                className={cn(
                  'rounded-[5px] border px-2 py-1 text-[11px] font-medium transition-colors',
                  active
                    ? 'border-amber-signal/60 bg-amber-signal/10 text-amber-700 dark:text-amber-300'
                    : 'border-hairline bg-paper text-slate-muted hover:text-ink dark:border-zinc-700 dark:bg-zinc-950 dark:hover:text-zinc-200',
                )}
              >
                {isZh ? preset.labelZh : preset.labelEn}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="toggle-module-config-btn"
            onClick={() => setDrawerOpen((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors',
              drawerOpen
                ? 'border-ink bg-ink text-white'
                : 'border-hairline bg-white text-ink hover:bg-paper dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {isZh ? `模块开关 (${enabledExtCount}/9)` : `Modules (${enabledExtCount}/9)`}
          </button>
        </div>
      </div>

      {/* Expandable Module Switcher Panel */}
      {drawerOpen && (
        <div
          data-testid="module-config-drawer"
          className="mt-3 border-t border-hairline pt-3 dark:border-zinc-800"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-ink dark:text-zinc-100">
              {isZh
                ? `核心 4 件套常驻（设备台账 · 质保理赔 · 经销商门户 · ${modules.gpsTelemetry ? 'GPS 监控 ON' : 'GPS 按品类关闭'}）— 当前预设：${activePreset.labelZh}`
                : `Core Modules Always On (Asset Registry · Warranty · Dealer Portal · ${modules.gpsTelemetry ? 'GPS ON' : 'GPS Off for Category'}) — Profile: ${activePreset.labelEn}`}
            </span>
            <span className="font-mono text-[10px] text-slate-muted">
              tenant_module_entitlements · {tenant.code}
            </span>
          </div>
          <p className="mb-2.5 text-[11px] text-slate-muted">
            {isZh ? activePreset.summaryZh : activePreset.summaryEn}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MODULE_ITEMS.map((m) => {
              const on = modules[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  data-testid={`module-toggle-${m.key}`}
                  onClick={() => toggleModule(m.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    on
                      ? m.tier === 'trade'
                        ? 'border-teal-deep/40 bg-teal-deep/10 text-teal-deep dark:text-teal-300'
                        : 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-hairline bg-paper text-slate-muted line-through opacity-75 dark:border-zinc-700 dark:bg-zinc-950',
                  )}
                >
                  {on && <Check className="h-3 w-3" />}
                  {isZh ? m.labelZh : m.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
