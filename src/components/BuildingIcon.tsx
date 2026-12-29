import {
  Activity,
  Aperture,
  Atom,
  Clock,
  Compass,
  Flame,
  Gauge,
  Globe,
  Infinity as InfinityIcon,
  Layers,
  Magnet,
  Music,
  Network,
  Orbit,
  Sparkles,
  Sun,
  Telescope,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import { BuildingDef } from '../types/game';

export function BuildingIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon: BuildingDef['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'pendulum':
      return <Activity className={className} />;
    case 'sundial':
      return <Sun className={className} />;
    case 'valve':
      return <Wind className={className} />;
    case 'turbine':
      return <Gauge className={className} />;
    case 'astrolabe':
      return <Orbit className={className} />;
    case 'sextant':
      return <Compass className={className} />;
    case 'comet':
      return <Sparkles className={className} />;
    case 'condenser':
      return <Zap className={className} />;
    case 'foundry':
      return <Flame className={className} />;
    case 'organ':
      return <Music className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'sphere':
      return <Globe className={className} />;
    case 'supercluster':
      return <Layers className={className} />;
    case 'filament':
      return <Network className={className} />;
    case 'attractor':
      return <Magnet className={className} />;
    case 'omega':
      return <Aperture className={className} />;
    case 'hypervoid':
      return <Atom className={className} />;
    case 'multiverse':
      return <Waves className={className} />;
    case 'chronocore':
      return <Telescope className={className} />;
    case 'horizon':
      return <InfinityIcon className={className} />;
  }
}
