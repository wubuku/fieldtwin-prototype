import * as React from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Layers3,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn, redactMonetaryText } from '@/lib/utils';
import { SEMANTIC_LAYERS, type SemanticLayerItem } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';
import {
  fieldtwinApi,
  type CanonicalHomePulse,
  type CanonicalSchemaAudit,
} from '@/api/fieldtwinApi';

export interface SemanticBindingRailProps {
  readonly activeLayer: SemanticLayerItem;
  readonly onSelectLayer: (id: string) => void;
  readonly homePulse?: CanonicalHomePulse | null;
  readonly schemaAudit?: CanonicalSchemaAudit | null;
}

export const SemanticBindingRail: React.FC<SemanticBindingRailProps> = ({
  activeLayer,
  onSelectLayer,
  homePulse,
  schemaAudit,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isZh = locale === 'zh';
  const [showXray, setShowXray] = useState<boolean>(false);
  const [liveTableSample, setLiveTableSample] = useState<{ tableName: string; rowCount: number } | null>(null);
  const activeCopy = t.layers[activeLayer.id as 'layer-1' | 'layer-2' | 'layer-3' | 'layer-4'];
  const canFollowLayerRoute = activeLayer.routeTo.startsWith('/rebates')
    ? persona.canSeeRebates
    : persona.canSeePricing;
  const maskLayerSnippet =
    (activeLayer.id === 'layer-3' && !persona.canSeeRebates) ||
    (activeLayer.id === 'layer-4' && !persona.canSeePricing);
  const matchedLiveLayer = React.useMemo(() => {
    const layers = homePulse?.semanticLayers;
    if (!layers || layers.length === 0) return null;
    const idxMap: Record<string, number> = { 'layer-1': 0, 'layer-2': 1, 'layer-3': 2, 'layer-4': 3 };
    const idx = idxMap[activeLayer.id] ?? 0;
    return layers[idx] ?? layers[0];
  }, [homePulse?.semanticLayers, activeLayer.id]);

  React.useEffect(() => {
    if (!showXray || maskLayerSnippet || !matchedLiveLayer?.table) {
      return;
    }
    let cancelled = false;
    void fieldtwinApi.queryCanonicalTable(matchedLiveLayer.table, { personaId: persona.id }).then((res) => {
      if (!cancelled && res.ok && res.data) {
        setLiveTableSample({
          tableName: res.data.tableName,
          rowCount: res.data.rowCount,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showXray, maskLayerSnippet, matchedLiveLayer?.table, persona.id]);

  const resolvedSnippet = maskLayerSnippet
    ? `{ "redacted_for_role": "${persona.roleCode}", "reason": "RBAC_COMMERCIAL_MASK" }`
    : matchedLiveLayer
      ? `{ "pg16_table": "${matchedLiveLayer.table}", "live_rows": ${matchedLiveLayer.rowCount}, "binding": ${activeLayer.liveSnippet} }`
      : activeLayer.liveSnippet;
  const resolvedField1Value = persona.canSeePricing
    ? activeCopy.field1Value
    : redactMonetaryText(activeCopy.field1Value, isZh);
  const resolvedField2Value = maskLayerSnippet
    ? isZh ? '按角色权限屏蔽商业规则/返利细节' : 'Commercial rule & rebate details masked for role'
    : persona.canSeePricing
      ? activeCopy.field2Value
      : redactMonetaryText(activeCopy.field2Value, isZh);
  const resolvedOutcomeValue = maskLayerSnippet
    ? isZh ? '仅展示技术语义绑定链路，商业金额与返利条款已脱敏。' : 'Semantic link verified; commercial pricing & rebate terms are masked.'
    : persona.canSeePricing
      ? activeCopy.outcomeValue
      : redactMonetaryText(activeCopy.outcomeValue, isZh);

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {t.home.archLabel}
          </span>
          <h2 className="font-display text-xl font-semibold text-ink dark:text-zinc-100">
            {t.home.archTitle}
          </h2>
        </div>

        {/* Default-collapsed Architecture X-Ray toggle */}
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[11px] text-slate-muted xl:inline">
            {t.home.archHint}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={showXray}
            onClick={() => setShowXray((prev) => !prev)}
            className={cn(
              'inline-flex items-center gap-2 rounded-[6px] border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors',
              showXray
                ? 'border-amber-signal bg-amber-tint text-amber-signal dark:bg-amber-signal/15'
                : 'border-hairline bg-paper text-slate-muted hover:text-ink dark:border-zinc-800 dark:bg-zinc-950',
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>{t.home.archXrayLabel}</span>
            <span
              className={cn(
                'inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors',
                showXray ? 'bg-amber-signal' : 'bg-zinc-300 dark:bg-zinc-700',
              )}
            >
              <span
                className={cn(
                  'h-3 w-3 rounded-full bg-white transition-transform duration-150',
                  showXray ? 'translate-x-3' : 'translate-x-0',
                )}
              />
            </span>
          </button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-hairline md:grid-cols-4 md:divide-x md:divide-y-0 dark:divide-zinc-800">
          {SEMANTIC_LAYERS.map((layer) => {
            const isSelected = layer.id === activeLayer.id;
            const copy = t.layers[layer.id as 'layer-1' | 'layer-2' | 'layer-3' | 'layer-4'];
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onSelectLayer(layer.id)}
                className={cn(
                  'relative flex flex-col items-start p-4 text-left transition-colors',
                  isSelected
                    ? 'bg-canvas dark:bg-zinc-900'
                    : 'bg-paper hover:bg-canvas/50 dark:bg-zinc-950 dark:hover:bg-zinc-900/50',
                )}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] bg-amber-signal"
                  />
                )}
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-amber-signal">
                    {layer.step}
                  </span>
                  <Badge tone={isSelected ? 'rail' : 'neutral'}>
                    {copy.badge}
                  </Badge>
                </div>
                <div className="mt-2.5 font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {copy.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-muted dark:text-zinc-400">
                  {copy.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Business-Readable Live Summary Strip (Default View) */}
        <div className="grid grid-cols-1 gap-4 border-t border-hairline bg-rail px-5 py-4 text-zinc-100 md:grid-cols-12 md:items-center dark:border-zinc-800">
          <div className="space-y-1 md:col-span-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-400">
              <Layers3 className="h-3.5 w-3.5 shrink-0" />
              <span>{activeCopy.field1Label}</span>
            </div>
            <div className="font-mono text-xs font-semibold text-white">
              {resolvedField1Value}
            </div>
          </div>

          <div className="space-y-1 border-t border-zinc-800 pt-3 md:col-span-4 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-green-400" />
              <span>{activeCopy.field2Label}</span>
            </div>
            <div className="text-xs font-medium text-zinc-100">
              {resolvedField2Value}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-800 pt-3 sm:flex-row sm:items-center sm:justify-between md:col-span-5 md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{activeCopy.outcomeLabel}</span>
              </div>
              <div className="text-xs leading-relaxed text-zinc-200">
                {resolvedOutcomeValue}
              </div>
            </div>

            <Link
              to={canFollowLayerRoute ? activeLayer.routeTo : persona.defaultRoute}
              className="inline-flex shrink-0 items-center gap-1 rounded-[5px] border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-mono text-[11px] font-medium text-white transition-colors hover:border-amber-signal hover:text-amber-300"
            >
              {canFollowLayerRoute
                ? activeCopy.ctaLabel
                : isZh
                  ? '返回工程工作台'
                  : 'Eng Workspace'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Optional Collapsible Architecture X-Ray Drawer (OFF by default) */}
        {showXray && (
          <div className="flex flex-col gap-2 border-t border-zinc-800 bg-zinc-950 px-5 py-3 text-zinc-300 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-amber-400">
              <Code2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t.home.archXrayActive}:</span>
              <span className="text-zinc-100">{activeLayer.schemaKey}</span>
              {schemaAudit && (
                <span className="rounded bg-emerald-950/80 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  {`PG16 ${schemaAudit.existingCount}/${schemaAudit.totalPlanned} tables · ${schemaAudit.populatedCount} populated`}
                </span>
              )}
              {homePulse?.semanticLayers && homePulse.semanticLayers.length > 0 && (
                <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-zinc-300">
                  {`${homePulse.semanticLayers.reduce((acc, item) => acc + item.rowCount, 0)} live rows`}
                </span>
              )}
              {liveTableSample && !maskLayerSnippet && (
                <span
                  data-testid="xray-live-table-sample"
                  className="rounded bg-amber-signal/20 px-1.5 py-0.5 text-[10px] text-amber-300"
                >
                  {`${liveTableSample.tableName}: ${liveTableSample.rowCount} sampled`}
                </span>
              )}
            </div>
            <code className="overflow-x-auto font-mono text-[11px] text-zinc-400">
              {resolvedSnippet}
            </code>
          </div>
        )}
      </Card>
    </section>
  );
};
