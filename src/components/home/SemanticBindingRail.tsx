import * as React from 'react';
import { Code2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { SEMANTIC_LAYERS, type SemanticLayerItem } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';

export interface SemanticBindingRailProps {
  readonly activeLayer: SemanticLayerItem;
  readonly onSelectLayer: (id: string) => void;
}

export const SemanticBindingRail: React.FC<SemanticBindingRailProps> = ({
  activeLayer,
  onSelectLayer,
}) => {
  const { t } = useLocale();

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-muted">
            {t.home.archLabel}
          </span>
          <h2 className="font-display text-xl font-semibold text-ink dark:text-zinc-100">
            {t.home.archTitle}
          </h2>
        </div>
        <span className="font-mono text-[11px] text-slate-muted">
          {t.home.archHint}
        </span>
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
                    {copy?.badge ?? layer.badge}
                  </Badge>
                </div>
                <div className="mt-2.5 font-display text-sm font-semibold text-ink dark:text-zinc-100">
                  {copy?.title ?? layer.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-muted dark:text-zinc-400">
                  {copy?.subtitle ?? layer.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline bg-rail px-5 py-3.5 text-zinc-100 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-center gap-2 font-mono text-[11px] text-amber-400">
            <Code2 className="h-4 w-4 shrink-0" />
            <span>{activeLayer.schemaKey}</span>
          </div>
          <code className="overflow-x-auto font-mono text-[11px] text-zinc-200">
            {activeLayer.liveSnippet}
          </code>
        </div>
      </Card>
    </section>
  );
};
