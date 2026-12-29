import * as React from 'react';
import {
  Snowflake,
  ScanLine,
  Clock,
  Calendar,
  ZoomIn,
  Wrench,
  FileText,
  Layers,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BlueForceThreeViewer, type TwinBomGroup } from '@/components/twin/BlueForceThreeViewer';
import { cn } from '@/lib/utils';
import {
  ASSETS,
  WARRANTY_SCENARIOS,
  type EvidencePhoto,
  type WarrantyScenario,
} from '@/data/mockData';
import type { ScenarioId } from '@/hooks/useWarrantyAdjudication';
import { useLocale } from '@/i18n/LocaleContext';

export interface FieldEvidencePanelProps {
  readonly scenario: WarrantyScenario;
  readonly onSelectScenario: (id: ScenarioId) => void;
  readonly onOpenLightbox: (id: EvidencePhoto['id']) => void;
}

const SCENARIO_LIST: readonly WarrantyScenario[] = [
  WARRANTY_SCENARIOS.lighttower_3d,
  WARRANTY_SCENARIOS.starter,
  WARRANTY_SCENARIOS.engine,
  WARRANTY_SCENARIOS.filter,
  WARRANTY_SCENARIOS.heater_l0,
];

export const FieldEvidencePanel: React.FC<FieldEvidencePanelProps> = ({
  scenario,
  onSelectScenario,
  onOpenLightbox,
}) => {
  const { locale, t } = useLocale();
  const isZh = locale === 'zh';
  const [activeCallout, setActiveCallout] = React.useState<string>(scenario.defaultCallout ?? '#07');
  const [selectedGroup, setSelectedGroup] = React.useState<TwinBomGroup | null>(null);

  React.useEffect(() => {
    if (scenario.defaultCallout) {
      setActiveCallout(scenario.defaultCallout);
      setSelectedGroup(null);
    }
  }, [scenario.id, scenario.defaultCallout]);

  return (
    <div className="space-y-5">
      {/* 3D Cutaway Viewport (L3) or Graceful 2D/Direct-Product Fallback (L0) */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="font-semibold text-ink dark:text-zinc-100">
              {scenario.assetSerial}
            </span>
            <Badge tone={scenario.has3DModel ? 'moss' : 'amber'}>
              {scenario.maturityLevel} ·{' '}
              {scenario.has3DModel
                ? '3D + BOM'
                : isZh
                  ? '无 3D / 无 BOM'
                  : 'NO 3D / NO BOM'}
            </Badge>
            <span className="text-slate-muted">
              {scenario.has3DModel
                ? t.warranty.faultLocalization
                : isZh
                  ? '单品直报与发票 OCR 降级视图'
                  : 'Direct Product & Invoice OCR Fallback'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {SCENARIO_LIST.map((item) => {
              const active = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScenario(item.id)}
                  className={cn(
                    'rounded-[5px] px-2.5 py-1 font-mono text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-rail text-white'
                      : 'border border-hairline bg-canvas text-slate-muted hover:text-ink dark:border-zinc-700 dark:bg-zinc-900',
                  )}
                >
                  {item.id === 'lighttower_3d'
                    ? t.warranty.tabLightTower3D
                    : item.id === 'starter'
                      ? t.warranty.tabStarter
                      : item.id === 'engine'
                        ? t.warranty.tabEngine
                        : item.id === 'filter'
                          ? t.warranty.tabFilter
                          : t.warranty.tabHeaterL0}
                </button>
              );
            })}
          </div>
        </div>

        {scenario.twinManifestUrl ? (
          <div>
            <BlueForceThreeViewer
              manifestUrl={scenario.twinManifestUrl}
              activeCallout={activeCallout}
              onSelectCallout={(c, grp) => {
                setActiveCallout(c);
                if (grp) setSelectedGroup(grp);
              }}
              onManifestLoaded={(manifest) => {
                const norm = (scenario.defaultCallout ?? '#07').replace(/^#/, '').padStart(2, '0');
                const found = manifest.bom_groups.find((g) => g.callout_code === norm);
                if (found) setSelectedGroup(found);
              }}
              compact
              isZh={isZh}
              className="h-[360px] w-full"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-canvas px-4 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 font-mono">
                <span className="rounded bg-amber-signal px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {activeCallout}
                </span>
                <span className="font-semibold text-ink dark:text-zinc-100">
                  {selectedGroup
                    ? isZh
                      ? selectedGroup.title
                      : selectedGroup.title_en
                    : isZh
                      ? '左侧机罩与 ComAp IL4-AMF25 控制柜'
                      : 'Left Canopy & ComAp IL4-AMF25 Control Cabinet'}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-muted">
                <span>{selectedGroup?.product_code ?? 'BF-4LTHB7P-ASM07'}</span>
                <span>·</span>
                <span>SRT {(selectedGroup?.srt_hours ?? 1.5).toFixed(1)}h</span>
                <span>·</span>
                <span className="text-amber-signal">
                  {selectedGroup
                    ? (selectedGroup.pass_through_oem_name ?? (isZh ? '主机厂直保' : 'Host OEM'))
                    : 'ComAp OEM'}
                </span>
              </div>
            </div>
          </div>
        ) : scenario.has3DModel ? (
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-well drafting-grid">
            <img
              src={ASSETS.heroGeneratorTwin}
              alt="G100-T4F 3D Cutaway Fault Pin View"
              className="h-full w-full object-cover"
            />

            {SCENARIO_LIST.filter((item) => item.has3DModel && !item.twinManifestUrl).map((item) => {
              const isSelected = item.id === scenario.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScenario(item.id)}
                  style={{ left: `${item.pinX}%`, top: `${item.pinY}%` }}
                  aria-label={`Select fault ${item.partTitle}`}
                  className={cn(
                    'absolute -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none',
                    isSelected ? 'z-20' : 'z-10',
                  )}
                >
                  <span
                    className={cn(
                      'relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-elevated transition-transform duration-200 ease-spring',
                      isSelected ? 'scale-115 bg-crimson' : 'bg-rail/85 hover:scale-110',
                    )}
                  >
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute -inset-1.5 rounded-full border-2 border-crimson opacity-60 animate-telemetry"
                      />
                    )}
                    <span className="h-2 w-2 rounded-full bg-white" />
                  </span>
                  {isSelected && (
                    <span className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-rail px-2.5 py-1 font-mono text-[10px] font-medium text-white shadow-sm">
                      {item.partNumber} · {item.faultCode.split(' ')[0]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4 bg-canvas/80 p-5 drafting-grid dark:bg-zinc-900/70">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-[8px] border border-hairline bg-paper p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-amber-signal" />
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-signal">
                    {isZh
                      ? 'L0 冷启动模式 · 零 3D / 零 BOM 依赖'
                      : 'L0 COLD-START · ZERO 3D / ZERO BOM DEPENDENCY'}
                  </span>
                </div>
                <div className="font-display text-lg font-semibold text-ink dark:text-zinc-100">
                  {scenario.productCode} ·{' '}
                  {isZh ? '75万 BTU 无焰工业加热器' : '750K BTU Flameless Industrial Heater'}
                </div>
                <p className="text-xs text-slate-muted dark:text-zinc-400">
                  {isZh
                    ? '该 Product 尚未维护 ProductAssoc BOM 树或 3D 剖面模型；系统自动降级为单品直报与发票 OCR 行项目表单，全链路照常流转。'
                    : 'No ProductAssoc BOM tree or 3D cutaway is registered for this Product; UI degrades cleanly to direct Product + invoice OCR intake.'}
                </p>
              </div>
              <Badge tone="amber">{scenario.catalogMatchStatus}</Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[8px] border border-hairline bg-paper p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  <FileText className="h-3.5 w-3.5 text-ink dark:text-zinc-300" />
                  {isZh ? '自由录入 / 发票 OCR 料号' : 'Free-Form / Invoice OCR Part'}
                </div>
                <div className="mt-1.5 font-mono text-sm font-semibold text-ink dark:text-zinc-100">
                  IGN-MOD-750
                </div>
                <p className="mt-1 text-[11px] text-slate-muted">
                  {isZh
                    ? 'catalog_match_status = UNCATALOGED · 未阻塞提交'
                    : 'catalog_match_status = UNCATALOGED · Non-blocking'}
                </p>
              </div>
              <div className="rounded-[8px] border border-hairline bg-paper p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-muted">
                  {isZh ? '生效兜底规则 (fallback_policy)' : 'Active fallback_policy'}
                </div>
                <div className="mt-1.5 font-mono text-xs font-semibold text-amber-signal">
                  default_labor_cap_hours: 2.0h
                </div>
                <p className="mt-1 text-[11px] text-slate-muted">
                  {isZh
                    ? 'allow_whole_unit_claim = true · 自动路由 P1 复核'
                    : 'allow_whole_unit_claim = true · Routes to P1 review'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Dual-Dimension Warranty Clocks */}
        {(() => {
          const excessStockMonths = Math.max(0, scenario.stockWaitMonths - scenario.stockGraceMonths);
          const effectiveMonths = scenario.monthsElapsed + excessStockMonths;
          const calendarPassed = effectiveMonths <= scenario.monthsLimit;
          const hoursPassed = scenario.hoursLogged <= scenario.hoursLimit;
          const stockWithinGrace = scenario.stockWaitMonths <= scenario.stockGraceMonths;
          const monthsPct = Math.min(100, (effectiveMonths / scenario.monthsLimit) * 100);
          const hoursPct = Math.min(100, (scenario.hoursLogged / scenario.hoursLimit) * 100);
          return (
            <div className="grid grid-cols-1 divide-y divide-hairline border-t border-hairline bg-paper sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                    <Calendar className={cn('h-3.5 w-3.5', calendarPassed ? 'text-moss' : 'text-crimson')} />
                    {t.warranty.calendarClock}
                  </span>
                  <Badge tone={calendarPassed ? 'moss' : 'crimson'}>
                    {calendarPassed ? t.warranty.inWarranty : isZh ? '已超日历质保' : 'CALENDAR EXPIRED'}
                  </Badge>
                </div>
                <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-lg font-semibold text-ink dark:text-zinc-100">
                    {effectiveMonths.toFixed(1)} MOS
                  </span>
                  <span className="text-xs text-slate-muted">
                    {t.warranty.limitPrefix} {scenario.monthsLimit.toFixed(1)} MOS
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                  <div
                    className={cn('h-full rounded-full', calendarPassed ? 'bg-moss' : 'bg-crimson')}
                    style={{ width: `${monthsPct.toFixed(1)}%` }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[10px] text-slate-muted">
                  {isZh
                    ? `出厂 ${scenario.shippedDate} → PDI ${scenario.commissioningDate} · 在库 ${scenario.stockWaitMonths.toFixed(1)} 月 ${stockWithinGrace ? '≤' : '>'} ${scenario.stockGraceMonths} 月宽限`
                    : `Ship ${scenario.shippedDate} → PDI ${scenario.commissioningDate} · ${scenario.stockWaitMonths.toFixed(1)}m ${stockWithinGrace ? '≤' : '>'} ${scenario.stockGraceMonths}m grace`}
                </p>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-muted">
                    <Clock className={cn('h-3.5 w-3.5', hoursPassed ? 'text-amber-signal' : 'text-crimson')} />
                    {t.warranty.engineHourClock}
                  </span>
                  <Badge tone={hoursPassed ? 'amber' : 'crimson'}>
                    {hoursPassed
                      ? `${hoursPct.toFixed(1)}% ${t.warranty.usedSuffix}`
                      : isZh
                        ? '已超运行小时'
                        : 'HOURS EXPIRED'}
                  </Badge>
                </div>
                <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-lg font-semibold text-ink dark:text-zinc-100">
                    {scenario.hoursLogged.toLocaleString('en-US', { minimumFractionDigits: 1 })} HRS
                  </span>
                  <span className="text-xs text-slate-muted">
                    {t.warranty.limitPrefix} {scenario.hoursLimit.toLocaleString('en-US')} HRS
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-well dark:bg-zinc-800">
                  <div
                    className={cn('h-full rounded-full', hoursPassed ? 'bg-amber-signal' : 'bg-crimson')}
                    style={{ width: `${hoursPct.toFixed(1)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })()}
      </Card>

      {/* Field Evidence Filmstrip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {scenario.evidencePhotos.map((photo) => {
          const fallbackCopy = t.evidence[photo.id];
          const photoTitle = isZh
            ? (photo.titleZh ?? fallbackCopy.title)
            : (photo.titleEn ?? fallbackCopy.title);
          const photoConfidence = isZh
            ? (photo.confidenceZh ?? fallbackCopy.confidence)
            : (photo.confidenceEn ?? fallbackCopy.confidence);
          return (
            <Card key={photo.id} className="group overflow-hidden">
              <button
                type="button"
                onClick={() => onOpenLightbox(photo.id)}
                className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-signal"
              >
                <div className="relative h-36 w-full overflow-hidden bg-rail">
                  <img
                    src={photo.imageSrc}
                    alt={photoTitle}
                    className="h-full w-full object-cover transition-transform duration-300 ease-spring group-hover:scale-[1.03]"
                  />
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-[4px] bg-rail/80 px-2 py-1 font-mono text-[10px] text-white backdrop-blur-sm">
                    <ZoomIn className="h-3 w-3" />
                    {t.warranty.inspectOcr}
                  </span>
                </div>
                <div className="space-y-1 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-ink dark:text-zinc-100">
                      {photoTitle}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold text-moss">
                      <ScanLine className="h-3 w-3" />
                      {photo.ocrExtracted}
                    </span>
                  </div>
                  <p className="font-mono text-[10px] text-slate-muted">
                    {photoConfidence}
                  </p>
                </div>
              </button>
            </Card>
          );
        })}
      </div>

      {/* Human Field Technician Dispatch Note */}
      <Card recessed className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-amber-signal" />
            <span className="font-display text-sm font-semibold text-ink dark:text-zinc-100">
              {t.warranty.fieldDispatchNote} · {scenario.dispatchNote.technician}
            </span>
          </div>
          <Badge tone="amber">
            <Snowflake className="h-3 w-3" />
            {isZh ? scenario.dispatchNote.ambientTempZh : scenario.dispatchNote.ambientTempEn}
          </Badge>
        </div>

        <p className="mt-2.5 max-w-[65ch] text-sm leading-relaxed text-ink/90 dark:text-zinc-300">
          “{isZh ? scenario.dispatchNote.quoteZh : scenario.dispatchNote.quoteEn}”
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-muted">
          <span>{scenario.dispatchNote.truck}</span>
          <span>·</span>
          <span>{isZh ? scenario.dispatchNote.siteZh : scenario.dispatchNote.siteEn}</span>
          <span>·</span>
          <span>{scenario.dispatchNote.timestamp}</span>
        </div>
      </Card>
    </div>
  );
};
