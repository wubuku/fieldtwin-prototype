import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { FieldEvidencePanel } from '@/components/warranty/FieldEvidencePanel';
import { AdjudicationVerdictPanel } from '@/components/warranty/AdjudicationVerdictPanel';
import { EvidenceLightbox } from '@/components/warranty/EvidenceLightbox';
import { useWarrantyAdjudication } from '@/hooks/useWarrantyAdjudication';
import { DEALER_CONTEXT } from '@/data/mockData';
import { useLocale } from '@/i18n/LocaleContext';
import { usePersona } from '@/context/PersonaContext';

export interface WarrantyWorkbenchPageProps {
  readonly className?: string;
}

export const WarrantyWorkbenchPage: React.FC<WarrantyWorkbenchPageProps> = ({
  className,
}) => {
  const { locale, t } = useLocale();
  const { persona } = usePersona();
  const isDealerView = persona.id === 'p5';
  const {
    scenario,
    selectScenario,
    coldWeatherOverride,
    toggleColdWeatherOverride,
    finalPayout,
    settledScenarios,
    settleCurrentScenario,
    lightboxPhoto,
    openLightbox,
    closeLightbox,
  } = useWarrantyAdjudication();

  return (
    <div className={className ?? 'space-y-6'}>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-muted hover:text-ink dark:hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.warranty.backToHome}
          </Link>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl dark:text-zinc-100">
            {t.warranty.pageTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-muted">
            {DEALER_CONTEXT.dealerName} · {DEALER_CONTEXT.assetModel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="neutral">{DEALER_CONTEXT.agreementId}</Badge>
          <Badge tone="moss">{t.warranty.dualClockVerified}</Badge>
        </div>
      </header>

      {isDealerView && (
        <div className="flex items-center gap-2.5 rounded-[8px] border border-amber-signal/35 bg-amber-tint px-4 py-2.5 text-xs text-ink">
          <Eye className="h-4 w-4 shrink-0 text-amber-signal" />
          <span>
            {locale === 'zh'
              ? '当前为经销商服务经理（P5）协作视图：可核对规则依据与 SRT 核定明细，最终签发贷项单与人工覆写由主机厂 P1 审批。'
              : 'Viewing as Dealer Service Manager (P5): inspect rule citations and SRT line items. Final Credit Memo issuance & overrides require OEM P1 sign-off.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FieldEvidencePanel
            scenario={scenario}
            onSelectScenario={selectScenario}
            onOpenLightbox={openLightbox}
          />
        </div>
        <div className="lg:col-span-5">
          <AdjudicationVerdictPanel
            scenario={scenario}
            coldWeatherOverride={coldWeatherOverride}
            onToggleOverride={toggleColdWeatherOverride}
            finalPayout={finalPayout}
            isSettled={Boolean(settledScenarios[scenario.id])}
            onSettle={settleCurrentScenario}
          />
        </div>
      </div>

      <EvidenceLightbox photo={lightboxPhoto} onClose={closeLightbox} />
    </div>
  );
};
