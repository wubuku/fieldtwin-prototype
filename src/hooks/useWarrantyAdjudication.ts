import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  WARRANTY_SCENARIOS,
  type WarrantyScenario,
  type EvidencePhoto,
} from '@/data/mockData';

export type ScenarioId = WarrantyScenario['id'];

export interface UseWarrantyAdjudicationResult {
  readonly scenarioId: ScenarioId;
  readonly scenario: WarrantyScenario;
  readonly selectScenario: (id: ScenarioId) => void;
  readonly coldWeatherOverride: boolean;
  readonly toggleColdWeatherOverride: () => void;
  readonly finalPayout: number;
  readonly settledScenarios: Readonly<Record<string, boolean>>;
  readonly settleCurrentScenario: () => void;
  readonly appealedScenarios: Readonly<Record<string, boolean>>;
  readonly submitAppealCurrentScenario: () => void;
  readonly lightboxPhoto: EvidencePhoto | null;
  readonly openLightbox: (id: EvidencePhoto['id']) => void;
  readonly closeLightbox: () => void;
}

export function useWarrantyAdjudication(): UseWarrantyAdjudicationResult {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialParam = searchParams.get('scenario');
  const validInitial: ScenarioId =
    initialParam === 'engine' ||
    initialParam === 'filter' ||
    initialParam === 'heater_l0' ||
    initialParam === 'lighttower_3d'
      ? initialParam
      : 'starter';

  const [scenarioId, setScenarioId] = useState<ScenarioId>(validInitial);
  const [overrideByScenario, setOverrideByScenario] = useState<Record<string, boolean>>({});
  const [settledScenarios, setSettledScenarios] = useState<Record<string, boolean>>({});
  const [appealedScenarios, setAppealedScenarios] = useState<Record<string, boolean>>({});
  const [lightboxId, setLightboxId] = useState<EvidencePhoto['id'] | null>(null);

  useEffect(() => {
    const p = searchParams.get('scenario');
    if (
      p === 'starter' ||
      p === 'engine' ||
      p === 'filter' ||
      p === 'heater_l0' ||
      p === 'lighttower_3d'
    ) {
      setScenarioId(p);
    }
  }, [searchParams]);

  const scenario = WARRANTY_SCENARIOS[scenarioId];
  const coldWeatherOverride = Boolean(
    scenario.supportsColdWeatherOverride && overrideByScenario[scenarioId],
  );

  const selectScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setSearchParams({ scenario: id }, { replace: true });
  };

  const toggleColdWeatherOverride = () => {
    if (!scenario.supportsColdWeatherOverride || settledScenarios[scenario.id]) return;
    setOverrideByScenario((prev) => ({
      ...prev,
      [scenario.id]: !prev[scenario.id],
    }));
  };

  const finalPayout = useMemo(() => {
    if (scenario.supportsColdWeatherOverride && coldWeatherOverride) {
      return scenario.standardPayout + scenario.overrideDelta;
    }
    return scenario.standardPayout;
  }, [scenario, coldWeatherOverride]);

  const settleCurrentScenario = () => {
    setSettledScenarios((prev) => ({ ...prev, [scenario.id]: true }));
  };

  const submitAppealCurrentScenario = () => {
    if (scenario.id !== 'filter') return;
    setAppealedScenarios((prev) => ({ ...prev, [scenario.id]: true }));
  };

  const lightboxPhoto = useMemo(
    () => scenario.evidencePhotos.find((p) => p.id === lightboxId) ?? null,
    [scenario, lightboxId],
  );

  return {
    scenarioId,
    scenario,
    selectScenario,
    coldWeatherOverride,
    toggleColdWeatherOverride,
    finalPayout,
    settledScenarios,
    settleCurrentScenario,
    appealedScenarios,
    submitAppealCurrentScenario,
    lightboxPhoto,
    openLightbox: (id) => setLightboxId(id),
    closeLightbox: () => setLightboxId(null),
  };
}
