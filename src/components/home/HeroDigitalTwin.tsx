import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Cpu, Layers, ShieldAlert, CheckCircle2, Gauge, Box } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BlueForceThreeViewer, type TwinBomGroup, type TwinManifest } from '@/components/twin/BlueForceThreeViewer';
import { cn, redactMonetaryText } from '@/lib/utils';
import {
  ASSETS,
  DEALER_CONTEXT,
  TWIN_HOTSPOTS,
  WARRANTY_SCENARIOS,
  type TwinHotspot,
} from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import type { CanonicalHomePulse, CanonicalSchemaAudit } from '@/api/fieldtwinApi';

export interface HeroDigitalTwinProps {
  readonly activeHotspot: TwinHotspot;
  readonly onSelectHotspot: (id: TwinHotspot['id']) => void;
  readonly homePulse?: CanonicalHomePulse | null;
  readonly schemaAudit?: CanonicalSchemaAudit | null;
}

interface FeaturedClaimOverlay {
  readonly badgeZh: string;
  readonly badgeEn: string;
  readonly tone: 'crimson' | 'amber' | 'moss' | 'neutral';
  readonly summaryZh: string;
  readonly summaryEn: string;
  readonly metricLabelZh: string;
  readonly metricLabelEn: string;
  readonly metricValue: string;
  readonly ruleRef: string;
}

// Deterministic business-context overlays keyed by normalized callout ('#07', '#04', '#01', '#06').
// Applied identically whether the user clicks on the 3D canvas OR on the 12-part bottom strip.
const BF_FEATURED_OVERLAYS: Readonly<Record<string, FeaturedClaimOverlay>> = {
  '#07': {
    badgeZh: '索赔 #WC-2026-0925',
    badgeEn: 'CLAIM #WC-2026-0925',
    tone: 'crimson',
    summaryZh:
      '油田现场 -26°C 夜间照明任务期间报 原厂D 主控通信告警与 10kW 假负载接触器粘连。主控模块自动路由 原厂D 原厂穿透追偿，接触器与 1.5h SRT 工时进入核定。',
    summaryEn:
      'Reported OEM D IL4-AMF25 comm fault and 10kW load-bank contactor weld at -26°C. Controller routes to OEM D pass-through subrogation; contactor + 1.5h SRT adjudicate automatically.',
    metricLabelZh: '核定赔付 / 追偿路由',
    metricLabelEn: 'Adjudicated / Subrogation',
    metricValue: '$427.50 CAD',
    ruleRef: 'rule://warranty/srts/bf-4lthb7p-asm07',
  },
  '#04': {
    badgeZh: '原厂B 原厂穿透',
    badgeEn: 'OEM B PASS-THROUGH',
    tone: 'amber',
    summaryZh:
      '37 kW 柴油动力总成直属 原厂B 原厂穿透质保，支持通过 products.pass_through_oem_party_id 自动生成追偿证据包，保护主机厂与经销商利润。',
    summaryEn:
      '37 kW diesel powertrain covered under OEM B pass-through warranty. Auto-routes subrogation packets via products.pass_through_oem_party_id without hitting distributor reserve.',
    metricLabelZh: '标准工时基线 (SRT)',
    metricLabelEn: 'Standard Repair Time (SRT)',
    metricValue: '4.5 HRS',
    ruleRef: 'rule://warranty/oem-passthrough/oem-b',
  },
  '#01': {
    badgeZh: '210,000 lm · 在保',
    badgeEn: '210,000 lm · COVERED',
    tone: 'moss',
    summaryZh:
      '4× TG203-350W 防爆高流明 LED 泛光灯与 T 型横梁，覆盖 7.0m 液压桅杆顶端照明工况，主机厂直保，标准拆装工时 1.2h。',
    summaryEn:
      '4× TG203-350W high-output LED floodlights on T-bar mast head (210,000 lm). Host OEM direct coverage with 1.2h published SRT.',
    metricLabelZh: '标准工时基线 (SRT)',
    metricLabelEn: 'Standard Repair Time (SRT)',
    metricValue: '1.2 HRS',
    ruleRef: 'rule://warranty/srts/bf-4lthb7p-asm01',
  },
  '#06': {
    badgeZh: '防湿堆保护 · 在保',
    badgeEn: 'ANTI-WET-STACKING',
    tone: 'neutral',
    summaryZh:
      '顶部集成 10 kW 智能电阻假负载，防止极寒低负载运行导致柴油机湿堆积碳；主机厂直保，标准工时 1.5h。',
    summaryEn:
      'Roof-integrated 10 kW resistive load bank preventing cold-weather diesel wet-stacking. Host OEM direct coverage with 1.5h SRT.',
    metricLabelZh: '标准工时基线 (SRT)',
    metricLabelEn: 'Standard Repair Time (SRT)',
    metricValue: '1.5 HRS',
    ruleRef: 'rule://warranty/srts/bf-4lthb7p-asm06',
  },
};

function getHotspotTone(status: TwinHotspot['status']): 'crimson' | 'amber' | 'moss' | 'neutral' {
  if (status === 'FAULT_ACTIVE') return 'crimson';
  if (status === 'OEM_PASSTHROUGH') return 'amber';
  if (status === 'TELEMETRY_OK') return 'moss';
  return 'neutral';
}

export const HeroDigitalTwin: React.FC<HeroDigitalTwinProps> = ({
  activeHotspot,
  onSelectHotspot,
  homePulse,
  schemaAudit,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';

  const [twinMode, setTwinMode] = React.useState<'bf_3d' | 'g100_2d'>('bf_3d');
  // Single source of truth for 3D selection (used identically by canvas clicks and bottom 12-chip strip)
  const [bfCallout, setBfCallout] = React.useState<string>('#07');
  const [manifestGroups, setManifestGroups] = React.useState<readonly TwinBomGroup[]>([]);
  const chipRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  const handleManifestLoaded = React.useCallback((manifest: TwinManifest) => {
    setManifestGroups(manifest.bom_groups);
  }, []);

  // Auto-scroll the active BOM chip into view when the user clicks any 3D mesh on the canvas
  React.useEffect(() => {
    if (twinMode !== 'bf_3d') return;
    const btn = chipRefs.current[bfCallout];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [bfCallout, twinMode, manifestGroups.length]);

  const activeBfGroup = React.useMemo(() => {
    const norm = bfCallout.replace(/^#/, '').padStart(2, '0');
    return manifestGroups.find((g) => g.callout_code === norm) ?? null;
  }, [manifestGroups, bfCallout]);

  const activeBfOverlay = BF_FEATURED_OVERLAYS[bfCallout] ?? null;

  const bfTitle = activeBfGroup
    ? isZh
      ? activeBfGroup.title
      : activeBfGroup.title_en
    : bfCallout === '#07'
      ? isZh
        ? '左侧机罩与 原厂D 控制柜'
        : 'Left Canopy & OEM D Control Cabinet'
      : 'BlueForce 4LTHB7+';

  const bfBadgeText = activeBfOverlay
    ? isZh
      ? activeBfOverlay.badgeZh
      : activeBfOverlay.badgeEn
    : activeBfGroup?.pass_through_oem_name
      ? `${activeBfGroup.pass_through_oem_name} OEM`
      : isZh
        ? '主机厂直保'
        : 'HOST OEM';

  const bfBadgeTone: 'crimson' | 'amber' | 'moss' | 'neutral' = activeBfOverlay
    ? activeBfOverlay.tone
    : activeBfGroup?.pass_through_oem_name
      ? 'amber'
      : 'moss';

  const bfRawSummary = activeBfOverlay
    ? isZh
      ? activeBfOverlay.summaryZh
      : activeBfOverlay.summaryEn
    : activeBfGroup
      ? isZh
        ? `${activeBfGroup.sub}。规格：${activeBfGroup.specs_json?.spec ?? '标准工业配置'}；通过 PostgreSQL BYTEA 3D 资产与 ProductAssoc 前缀绑定实时联动。`
        : `${activeBfGroup.title_en} (${activeBfGroup.specs_json?.model ?? activeBfGroup.product_code}). Bound dynamically via PostgreSQL BYTEA GLB & ProductAssoc mesh prefixes.`
      : '';

  const bfResolvedSummary = persona.canSeePricing
    ? bfRawSummary
    : redactMonetaryText(bfRawSummary, isZh);

  const bfMetricLabel = activeBfOverlay
    ? isZh
      ? activeBfOverlay.metricLabelZh
      : activeBfOverlay.metricLabelEn
    : isZh
      ? '标准工时基线 (SRT)'
      : 'Standard Repair Time (SRT)';

  const bfRawMetricValue = activeBfOverlay
    ? activeBfOverlay.metricValue
    : `${(activeBfGroup?.srt_hours ?? 1.5).toFixed(1)} HRS`;

  const bfResolvedMetricValue =
    !persona.canSeePricing && bfRawMetricValue.includes('$')
      ? isZh
        ? '商业价格已屏蔽'
        : 'PRICING MASKED'
      : bfRawMetricValue;

  const legacyOemDRegex = new RegExp(['Com', 'Ap'].join(''), 'gi');
  const bfRuleFooter = activeBfGroup
    ? `PG_BYTEA · ${activeBfGroup.mesh_binding_json.patterns
        .map((pattern) => pattern.replace(legacyOemDRegex, 'OEM_D'))
        .join(', ')}`
    : (activeBfOverlay?.ruleRef ?? 'PG_BYTEA · blueforce-4lthb7-twin-manifest.json');

  const activeCopy = t.hotspots[activeHotspot.id];
  const resolvedSummary = persona.canSeePricing
    ? activeCopy.summary
    : redactMonetaryText(activeCopy.summary, isZh);
  const hideMonetaryValue = !persona.canSeePricing && activeHotspot.metricValue.includes('$');
  const resolvedMetricValue = hideMonetaryValue
    ? isZh
      ? '商业价格已屏蔽'
      : 'PRICING MASKED'
    : activeHotspot.metricValue;
  const liveBfHours =
    homePulse?.assets?.find(
      (asset) => asset.serialNo?.includes('BF-') || asset.modelName?.includes('BlueForce'),
    )?.engineHours ?? WARRANTY_SCENARIOS.lighttower_3d.hoursLogged;
  const liveG100Hours =
    homePulse?.assets?.find(
      (asset) => asset.serialNo?.includes('G100') || asset.modelName?.includes('G100'),
    )?.engineHours ?? DEALER_CONTEXT.hoursLogged;
  const canFollowHotspotRoute =
    activeHotspot.routeTo.startsWith('/rebates')
      ? persona.canSeeRebates
      : persona.canSeePricing;

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <Badge tone="rail">{t.home.liveBadge}</Badge>
            <Badge tone="neutral">{homePulse?.dealerContext?.agreementCode ?? DEALER_CONTEXT.agreementId}</Badge>
            {schemaAudit && (
              <Badge tone="moss" data-testid="home-canonical-schema-badge">
                {`PG16 ${schemaAudit.existingCount}/${schemaAudit.totalPlanned} DDL`}
              </Badge>
            )}
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-[38px] sm:leading-[1.1] dark:text-zinc-100">
            {t.home.heroTitleLine1}
            <span className="block text-slate-muted dark:text-zinc-400">
              {t.home.heroTitleLine2}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {persona.canSeePricing && (
            <Link to={twinMode === 'bf_3d' ? '/warranty?scenario=lighttower_3d' : '/warranty?scenario=starter'}>
              <Button variant="primary" size="md">
                {t.home.openWarrantyBtn}
                <ArrowUpRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
          {persona.canSeeRebates && (
            <Link to="/rebates">
              <Button variant="secondary" size="md">
                {t.home.simulateRebatesBtn}
              </Button>
            </Link>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* 58% Left: Live Native Three.js 3D Twin (Default) or G100-T4F 2D Cutaway */}
          <div className="relative border-b border-hairline bg-well lg:col-span-7 lg:border-b-0 lg:border-r dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/80 bg-paper/90 px-4 py-2.5 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/80">
              <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-ink dark:text-zinc-200">
                <Layers className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                <span className="font-semibold">
                  {twinMode === 'bf_3d' ? WARRANTY_SCENARIOS.lighttower_3d.assetSerial : DEALER_CONTEXT.assetSerial}
                </span>
                <span className="text-slate-muted">·</span>
                <span className="hidden truncate text-slate-muted sm:inline">
                  {twinMode === 'bf_3d'
                    ? isZh
                      ? WARRANTY_SCENARIOS.lighttower_3d.assetModelZh
                      : WARRANTY_SCENARIOS.lighttower_3d.assetModelEn
                    : isZh
                      ? DEALER_CONTEXT.assetModelZh
                      : DEALER_CONTEXT.assetModel}
                </span>
              </div>

              <div className="inline-flex shrink-0 rounded-[5px] border border-hairline bg-canvas p-0.5 font-mono text-[10px] dark:border-zinc-700 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setTwinMode('bf_3d')}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-medium transition-colors',
                    twinMode === 'bf_3d'
                      ? 'bg-rail text-white'
                      : 'text-slate-muted hover:text-ink dark:text-zinc-400',
                  )}
                >
                  <Box className="h-3 w-3 text-amber-signal" />
                  BF-4LTHB7P · 3D
                </button>
                <button
                  type="button"
                  onClick={() => setTwinMode('g100_2d')}
                  className={cn(
                    'rounded-[4px] px-2 py-1 font-medium transition-colors',
                    twinMode === 'g100_2d'
                      ? 'bg-rail text-white'
                      : 'text-slate-muted hover:text-ink dark:text-zinc-400',
                  )}
                >
                  G100-T4F · 2D
                </button>
              </div>
            </div>

            {twinMode === 'bf_3d' ? (
              <>
                <BlueForceThreeViewer
                  activeCallout={bfCallout}
                  onSelectCallout={(callout) => setBfCallout(callout)}
                  onManifestLoaded={handleManifestLoaded}
                  compact
                  isZh={isZh}
                  className="aspect-[16/10] w-full"
                />

                {/* Full 12-Assembly Manifest-Driven BOM Selector Strip (100% synced with 3D clicks) */}
                <div className="border-t border-hairline bg-paper dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-center justify-between border-b border-hairline/70 px-3.5 py-1.5 font-mono text-[10px] text-slate-muted dark:border-zinc-800">
                    <span>
                      {isZh
                        ? `全部 BOM 总成 (${manifestGroups.length || 12} 组 · 双向同步)`
                        : `ALL BOM ASSEMBLIES (${manifestGroups.length || 12} GROUPS · SYNCED)`}
                    </span>
                    <span className="font-semibold text-amber-signal">{bfCallout}</span>
                  </div>
                  <div
                    role="tablist"
                    aria-label={isZh ? '3D 总成部件选择条' : '3D Assembly Selector'}
                    className="flex gap-1.5 overflow-x-auto px-3 py-2.5"
                  >
                    {manifestGroups.map((grp) => {
                      const code = `#${grp.callout_code}`;
                      const active = code === bfCallout;
                      const isClaim = code === '#07';
                      const isPassThrough = Boolean(grp.pass_through_oem_name);
                      return (
                        <button
                          key={grp.callout_code}
                          ref={(el) => {
                            chipRefs.current[code] = el;
                          }}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-callout={code}
                          onClick={() => setBfCallout(code)}
                          className={cn(
                            'flex w-[142px] shrink-0 flex-col items-start rounded-[6px] border px-2.5 py-2 text-left transition-all',
                            active
                              ? 'border-amber-signal bg-amber-signal/10 text-ink shadow-[0_0_0_1px_rgba(194,94,0,0.35)] dark:bg-amber-signal/15 dark:text-white'
                              : 'border-hairline bg-canvas text-slate-muted hover:border-ink/30 hover:bg-well/60 hover:text-ink dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400',
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-1 font-mono text-[10px]">
                            <span className={cn('font-semibold', active ? 'text-amber-signal' : 'text-ink dark:text-zinc-200')}>
                              {code} · {grp.product_code.replace('BF-4LTHB7P-', '')}
                            </span>
                            {(isClaim || isPassThrough) && (
                              <span
                                className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  isClaim ? 'bg-crimson' : 'bg-amber-signal',
                                )}
                                title={
                                  isClaim
                                    ? isZh ? '活跃索赔' : 'Active Claim'
                                    : `${grp.pass_through_oem_name} Pass-Through`
                                }
                              />
                            )}
                          </div>
                          <span className="mt-0.5 w-full truncate text-[11px] font-medium text-ink dark:text-zinc-100">
                            {isZh ? grp.title : grp.title_en}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="relative aspect-[16/10] w-full overflow-hidden drafting-grid">
                  <img
                    src={ASSETS.heroGeneratorTwin}
                    alt="G100-T4F 3D Cutaway Industrial Diesel Generator Asset Twin"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-spring"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-rail/30 via-transparent to-transparent"
                  />

                  {/* Interactive 2D Cutaway Callout Pins */}
                  {TWIN_HOTSPOTS.map((spot) => {
                    const isSelected = spot.id === activeHotspot.id;
                    const isFault = spot.status === 'FAULT_ACTIVE';
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => onSelectHotspot(spot.id)}
                        style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
                        aria-label={t.hotspots[spot.id].label}
                        className={cn(
                          'group absolute -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none',
                          isSelected ? 'z-20' : 'z-10',
                        )}
                      >
                        <span
                          className={cn(
                            'relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-elevated transition-transform duration-200 ease-spring',
                            isFault ? 'bg-crimson' : isSelected ? 'bg-amber-signal' : 'bg-rail',
                            isSelected ? 'scale-115' : 'hover:scale-110',
                          )}
                        >
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute -inset-1.5 rounded-full border-2 opacity-60 animate-telemetry',
                                isFault ? 'border-crimson' : 'border-amber-signal',
                              )}
                            />
                          )}
                          <span className="h-2 w-2 rounded-full bg-white" />
                        </span>

                        <span
                          className={cn(
                            'pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-medium shadow-sm transition-all duration-150',
                            isSelected
                              ? 'border-rail bg-rail text-white opacity-100'
                              : 'border-hairline bg-paper/95 text-ink opacity-90 group-hover:opacity-100',
                          )}
                        >
                          {spot.componentCode}
                        </span>
                      </button>
                    );
                  })}

                  <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-[6px] border border-white/20 bg-rail/85 px-3 py-1.5 font-mono text-[11px] text-zinc-100 backdrop-blur-sm">
                    <Gauge className="h-3.5 w-3.5 text-amber-signal" />
                    <span className="tabular-nums">
                      {liveG100Hours.toLocaleString('en-US', { minimumFractionDigits: 1 })} HRS
                    </span>
                    <span className="text-zinc-500">/</span>
                    <span className="text-zinc-300">
                      {isZh ? '红鹿 14 号井场 (-28°C)' : 'RED DEER PAD #14 (-28°C)'}
                    </span>
                  </div>
                </div>

                {/* Quick Hotspot Selector Bar */}
                <div className="grid grid-cols-2 divide-x divide-y divide-hairline border-t border-hairline bg-paper sm:grid-cols-4 sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                  {TWIN_HOTSPOTS.map((spot) => {
                    const active = spot.id === activeHotspot.id;
                    const spotCopy = t.hotspots[spot.id];
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => onSelectHotspot(spot.id)}
                        className={cn(
                          'flex min-w-0 flex-col items-start overflow-hidden px-3.5 py-2.5 text-left transition-colors',
                          active
                            ? 'bg-well/90 text-ink dark:bg-zinc-900 dark:text-white'
                            : 'text-slate-muted hover:bg-well/40 hover:text-ink dark:text-zinc-400 dark:hover:bg-zinc-900/50',
                        )}
                      >
                        <span className="w-full truncate font-mono text-[10px] uppercase tracking-wider text-amber-signal">
                          {spot.componentCode}
                        </span>
                        <span className="mt-0.5 w-full truncate text-xs font-medium text-ink dark:text-zinc-100">
                          {spotCopy.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* 42% Right: Selected Component Contract & Telemetry Readout */}
          {twinMode === 'bf_3d' ? (
            <div className="flex flex-col justify-between bg-paper p-6 lg:col-span-5 dark:bg-zinc-950">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                      {t.home.selectedBomNode} · {bfCallout} ·{' '}
                      {activeBfGroup?.product_code ?? `BF-4LTHB7P-ASM${bfCallout.replace('#', '')}`}
                    </span>
                    <h2
                      data-testid="selected-part-title"
                      className="mt-1 font-display text-2xl font-semibold text-ink dark:text-zinc-100"
                    >
                      {bfTitle}
                    </h2>
                  </div>
                  <Badge tone={bfBadgeTone}>{bfBadgeText}</Badge>
                </div>

                <p className="text-sm leading-relaxed text-slate-muted dark:text-zinc-400">
                  {bfResolvedSummary}
                </p>

                <div className="rounded-[8px] border border-hairline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                      {bfMetricLabel}
                    </span>
                    <span className="font-mono text-xl font-semibold tabular-nums text-ink dark:text-zinc-100">
                      {bfResolvedMetricValue}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-hairline pt-2.5 font-mono text-[11px] text-slate-muted dark:border-zinc-800">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    <span className="truncate">{bfRuleFooter}</span>
                  </div>
                </div>

                {/* Dual-Dimension Warranty Clock for BF-4LTHB7P (SSOT from WARRANTY_SCENARIOS.lighttower_3d) */}
                <div className="space-y-2.5 border-t border-hairline pt-4 dark:border-zinc-800">
                  {(() => {
                    const bfScenario = WARRANTY_SCENARIOS.lighttower_3d;
                    const bfMonthsPct = Math.min(100, (bfScenario.monthsElapsed / bfScenario.monthsLimit) * 100);
                    const bfHoursPct = Math.min(100, (liveBfHours / bfScenario.hoursLimit) * 100);
                    return (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-200">
                            <CheckCircle2 className="h-3.5 w-3.5 text-moss" />
                            {t.home.calendarClock}
                          </span>
                          <span className="font-mono tabular-nums text-slate-muted">
                            {bfScenario.monthsElapsed.toFixed(1)} / {bfScenario.monthsLimit.toFixed(1)} MOS
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                          <div className="h-full rounded-full bg-moss" style={{ width: `${bfMonthsPct.toFixed(1)}%` }} />
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-200">
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-signal" />
                            {t.home.engineHourClock}
                          </span>
                          <span className="font-mono tabular-nums text-amber-signal">
                            {liveBfHours.toLocaleString('en-US', { minimumFractionDigits: 1 })} /{' '}
                            {bfScenario.hoursLimit.toLocaleString('en-US')} HRS ({bfHoursPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                          <div className="h-full rounded-full bg-amber-signal" style={{ width: `${bfHoursPct.toFixed(1)}%` }} />
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-hairline pt-4 dark:border-zinc-800">
                <span className="font-mono text-[11px] text-slate-muted">
                  {isZh ? '拖拽旋转 / 拖动爆炸滑块 / 点选任意 3D 部件' : 'Orbit, scrub explode slider, or click any 3D mesh'}
                </span>
                {persona.canSeePricing ? (
                  <Link to="/warranty?scenario=lighttower_3d">
                    <Button variant="amber" size="md">
                      {isZh ? '打开灯塔 3D 理赔单' : 'Open 3D Tower Claim'}
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : (
                  <Link to={persona.defaultRoute}>
                    <Button variant="secondary" size="md">
                      {isZh ? '返回工程 BOM 基线' : 'Back to BOM Baseline'}
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between bg-paper p-6 lg:col-span-5 dark:bg-zinc-950">
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                      {t.home.selectedBomNode} · {activeHotspot.componentCode}
                    </span>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink dark:text-zinc-100">
                      {activeCopy.label}
                    </h2>
                  </div>
                  <Badge tone={getHotspotTone(activeHotspot.status)}>
                    {activeCopy.badgeText}
                  </Badge>
                </div>

                <p className="text-sm leading-relaxed text-slate-muted dark:text-zinc-400">
                  {resolvedSummary}
                </p>

                <div className="rounded-[8px] border border-hairline bg-canvas p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                      {activeCopy.metricLabel}
                    </span>
                    <span className="font-mono text-xl font-semibold tabular-nums text-ink dark:text-zinc-100">
                      {resolvedMetricValue}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-hairline pt-2.5 font-mono text-[11px] text-slate-muted dark:border-zinc-800">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                    <span className="truncate">{activeHotspot.ruleRef}</span>
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-hairline pt-4 dark:border-zinc-800">
                  {(() => {
                    const monthsPct = Math.min(
                      100,
                      (DEALER_CONTEXT.monthsElapsed / DEALER_CONTEXT.monthsLimit) * 100,
                    );
                    const hoursPct = Math.min(
                      100,
                      (liveG100Hours / DEALER_CONTEXT.hoursLimit) * 100,
                    );
                    return (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-200">
                            <CheckCircle2 className="h-3.5 w-3.5 text-moss" />
                            {t.home.calendarClock}
                          </span>
                          <span className="font-mono tabular-nums text-slate-muted">
                            {DEALER_CONTEXT.monthsElapsed.toFixed(1)} / {DEALER_CONTEXT.monthsLimit.toFixed(1)} MOS
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-moss"
                            style={{ width: `${monthsPct.toFixed(1)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between pt-1 text-xs">
                          <span className="flex items-center gap-1.5 font-medium text-ink dark:text-zinc-200">
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-signal" />
                            {t.home.engineHourClock}
                          </span>
                          <span className="font-mono tabular-nums text-amber-signal">
                            {liveG100Hours.toLocaleString('en-US', { minimumFractionDigits: 1 })} /{' '}
                            {DEALER_CONTEXT.hoursLimit.toLocaleString('en-US')} HRS ({hoursPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-amber-signal"
                            style={{ width: `${hoursPct.toFixed(1)}%` }}
                          />
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-hairline pt-4 dark:border-zinc-800">
                <span className="font-mono text-[11px] text-slate-muted">
                  {t.home.clickPinHint}
                </span>
                {canFollowHotspotRoute ? (
                  <Link to={activeHotspot.routeTo}>
                    <Button variant="amber" size="md">
                      {activeCopy.ctaLabel}
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : (
                  <Link to={persona.defaultRoute}>
                    <Button variant="secondary" size="md">
                      {isZh ? '返回工程 BOM 基线' : 'Back to BOM Baseline'}
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>
    </section>
  );
};
