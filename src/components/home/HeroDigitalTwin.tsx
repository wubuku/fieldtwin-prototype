import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Cpu, Layers, ShieldAlert, CheckCircle2, Gauge } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, redactMonetaryText } from '@/lib/utils';
import {
  ASSETS,
  DEALER_CONTEXT,
  TWIN_HOTSPOTS,
  type TwinHotspot,
} from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';

export interface HeroDigitalTwinProps {
  readonly activeHotspot: TwinHotspot;
  readonly onSelectHotspot: (id: TwinHotspot['id']) => void;
}

function getHotspotTone(status: TwinHotspot['status']): 'crimson' | 'amber' | 'moss' | 'neutral' {
  if (status === 'FAULT_ACTIVE') return 'crimson';
  if (status === 'OEM_PASSTHROUGH') return 'amber';
  if (status === 'TELEMETRY_OK') return 'moss';
  return 'neutral';
}

export const HeroDigitalTwin: React.FC<HeroDigitalTwinProps> = ({
  activeHotspot,
  onSelectHotspot,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';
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
            <Badge tone="neutral">{DEALER_CONTEXT.agreementId}</Badge>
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
            <Link to="/warranty?scenario=starter">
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
          {/* 58% Left: Interactive 3D Cutaway Stage */}
          <div className="relative border-b border-hairline bg-[#EAE8E2] lg:col-span-7 lg:border-b-0 lg:border-r dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-hairline/80 bg-paper/90 px-4 py-2.5 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/80">
              <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-ink dark:text-zinc-200">
                <Layers className="h-3.5 w-3.5 shrink-0 text-amber-signal" />
                <span className="font-semibold">{DEALER_CONTEXT.assetSerial}</span>
                <span className="text-slate-muted">·</span>
                <span className="hidden truncate text-slate-muted sm:inline">
                  {DEALER_CONTEXT.assetModel}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-slate-muted">
                <span className="h-2 w-2 rounded-full bg-moss animate-telemetry" />
                <span>{t.home.canBusSynced}</span>
              </div>
            </div>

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

              {/* Interactive 3D BOM Callout Pins */}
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
                <span className="tabular-nums">{DEALER_CONTEXT.hoursLogged.toLocaleString('en-US', { minimumFractionDigits: 1 })} HRS</span>
                <span className="text-zinc-500">/</span>
                <span className="text-zinc-300">RED DEER PAD #14 (-28°C)</span>
              </div>
            </div>

            {/* Quick Hotspot Selector Bar (fixed truncation) */}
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
          </div>

          {/* 42% Right: Selected Component Contract & Telemetry Readout */}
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
                    (DEALER_CONTEXT.hoursLogged / DEALER_CONTEXT.hoursLimit) * 100,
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
                          {DEALER_CONTEXT.hoursLogged.toLocaleString('en-US', { minimumFractionDigits: 1 })} /{' '}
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
        </div>
      </Card>
    </section>
  );
};
