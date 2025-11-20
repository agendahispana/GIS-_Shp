export interface GeoJsonFeature {
  type: string;
  properties: Record<string, any>;
  geometry: {
    type: string;
    coordinates: any[];
  };
}

export interface GeoJsonFeatureCollection {
  type: string;
  features: GeoJsonFeature[];
  fileName?: string;
}

export interface AnalysisMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export enum AppStatus {
  IDLE = 'IDLE',
  PARSING = 'PARSING',
  READY = 'READY',
  ERROR = 'ERROR'
}

declare global {
  interface Window {
    shpwrite: {
      download: (geojson: any, options?: any) => void;
    };
  }
}