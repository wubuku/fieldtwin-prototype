import * as React from 'react';
import { HeroDigitalTwin } from '@/components/home/HeroDigitalTwin';
import { AlbertaFieldPulse } from '@/components/home/AlbertaFieldPulse';
import { SemanticBindingRail } from '@/components/home/SemanticBindingRail';
import { useTwinHotspot } from '@/hooks/useTwinHotspot';

export interface HomePageProps {
  readonly className?: string;
}

export const HomePage: React.FC<HomePageProps> = ({ className }) => {
  const { activeHotspot, setActiveHotspotId, activeLayer, setActiveLayerId } =
    useTwinHotspot();

  return (
    <div className={className ?? 'space-y-8'}>
      <HeroDigitalTwin
        activeHotspot={activeHotspot}
        onSelectHotspot={setActiveHotspotId}
      />
      <AlbertaFieldPulse />
      <SemanticBindingRail
        activeLayer={activeLayer}
        onSelectLayer={setActiveLayerId}
      />
    </div>
  );
};
