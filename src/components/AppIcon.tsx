import {
  Compass,
  Disc3,
  Globe,
  Map as MapIcon,
  Moon,
  Phone,
  Play,
  Radio,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Usb,
} from 'lucide-react';
import type {AppIconKey} from '../types/launcher';

interface AppIconProps {
  icon: AppIconKey;
  className?: string;
  strokeWidth?: number;
}

export function AppIcon({icon, className = 'w-7 h-7', strokeWidth = 1.75}: AppIconProps) {
  switch (icon) {
    case 'usb':
      return <Usb className={className} strokeWidth={strokeWidth} />;
    case 'carplay':
      return <Smartphone className={className} strokeWidth={strokeWidth} />;
    case 'maps':
      return <MapIcon className={className} strokeWidth={strokeWidth} />;
    case 'youtube':
      return <Play className={className} strokeWidth={strokeWidth} />;
    case 'ytmusic':
      return <Disc3 className={className} strokeWidth={strokeWidth} />;
    case 'audio':
      return <SlidersHorizontal className={className} strokeWidth={strokeWidth} />;
    case 'dimmer':
      return <Moon className={className} strokeWidth={strokeWidth} />;
    case 'radio':
      return <Radio className={className} strokeWidth={strokeWidth} />;
    case 'phone':
      return <Phone className={className} strokeWidth={strokeWidth} />;
    case 'settings':
      return <Settings className={className} strokeWidth={strokeWidth} />;
    case 'globe':
      return <Globe className={className} strokeWidth={strokeWidth} />;
    case 'compass':
    default:
      return <Compass className={className} strokeWidth={strokeWidth} />;
  }
}
