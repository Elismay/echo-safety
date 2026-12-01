import { AlertTriangle, Building2, CircleSlash, CloudRain, Flame, MapPin, MountainSnow, Waves } from 'lucide-react';

export const SEVERITY_COLORS = {
  Low: '#22c55e',
  Moderate: '#eab308',
  High: '#f97316',
  Critical: '#ef4444',
  'Not Classified': '#94a3b8',
};

export const getSeverityTranslationKey = (severity) => {
  const normalizedSeverity = String(severity ?? '').trim().toLowerCase();
  const matchedSeverity = Object.keys(SEVERITY_COLORS).find(
    (value) => value.toLowerCase() === normalizedSeverity,
  );
  return matchedSeverity && matchedSeverity !== 'Not Classified'
    ? matchedSeverity.toLowerCase()
    : 'unclassified';
};

export const INCIDENT_TYPE_ICONS = {
  flood: Waves,
  snowfall: CloudRain,
  landslide: MountainSnow,
  wildfire: Flame,
  'blocked-road': CircleSlash,
  infrastructure: Building2,
  other: MapPin,
};

export const DEFAULT_INCIDENT_ICON = AlertTriangle;
