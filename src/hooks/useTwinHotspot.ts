import { useState, useMemo } from 'react';
import { TWIN_HOTSPOTS, SEMANTIC_LAYERS, type TwinHotspot, type SemanticLayerItem } from '@/data/mockData';

export interface UseTwinHotspotResult {
  readonly activeHotspot: TwinHotspot;
  readonly setActiveHotspotId: (id: TwinHotspot['id']) => void;
  readonly activeLayer: SemanticLayerItem;
  readonly setActiveLayerId: (id: string) => void;
}

export function useTwinHotspot(): UseTwinHotspotResult {
  const [activeHotspotId, setActiveHotspotId] = useState<TwinHotspot['id']>('starter');
  const [activeLayerId, setActiveLayerId] = useState<string>(SEMANTIC_LAYERS[0].id);

  const activeHotspot = useMemo(
    () => TWIN_HOTSPOTS.find((h) => h.id === activeHotspotId) ?? TWIN_HOTSPOTS[0],
    [activeHotspotId],
  );

  const activeLayer = useMemo(
    () => SEMANTIC_LAYERS.find((l) => l.id === activeLayerId) ?? SEMANTIC_LAYERS[0],
    [activeLayerId],
  );

  return {
    activeHotspot,
    setActiveHotspotId,
    activeLayer,
    setActiveLayerId,
  };
}
