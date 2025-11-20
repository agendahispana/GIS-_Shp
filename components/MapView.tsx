import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import { GeoJsonFeatureCollection } from '../types';
import { Map as MapIcon, Ruler, Square, Trash2, X } from 'lucide-react';

// Fix for default marker icons in Leaflet with ESM/CDN usage
const fixLeafletIcons = () => {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  });
};

// --- Geometry Helper Functions ---

/**
 * Calculates the area of a polygon on the earth sphere (in square meters).
 * Uses a spherical excess formula suitable for Leaflet LatLngs.
 */
const calculateGeodesicArea = (latLngs: L.LatLng[]): number => {
  if (latLngs.length < 3) return 0;
  let area = 0;
  const R = 6378137; // Earth radius in meters

  for (let i = 0; i < latLngs.length; i++) {
    const p1 = latLngs[i];
    const p2 = latLngs[(i + 1) % latLngs.length];
    
    const radX1 = (p1.lng * Math.PI) / 180;
    const radY1 = (p1.lat * Math.PI) / 180;
    const radX2 = (p2.lng * Math.PI) / 180;
    const radY2 = (p2.lat * Math.PI) / 180;

    area += (radX2 - radX1) * (2 + Math.sin(radY1) + Math.sin(radY2));
  }
  return Math.abs(area * R * R / 2.0);
};

const calculateTotalDistance = (latLngs: L.LatLng[]): number => {
  if (latLngs.length < 2) return 0;
  let totalDistance = 0;
  for (let i = 0; i < latLngs.length - 1; i++) {
    totalDistance += latLngs[i].distanceTo(latLngs[i + 1]);
  }
  return totalDistance;
};

const formatDistance = (meters: number) => {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
};

const formatArea = (sqMeters: number) => {
  if (sqMeters >= 1000000) return `${(sqMeters / 1000000).toFixed(2)} km²`;
  return `${Math.round(sqMeters)} m²`;
};

interface MapViewProps {
  data: GeoJsonFeatureCollection;
}

type MeasureMode = 'none' | 'distance' | 'area';

export const MapView: React.FC<MapViewProps> = ({ data }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.GeoJSON | null>(null);
  const measureLayerRef = useRef<L.LayerGroup | null>(null);

  // Measurement State
  const [measureMode, setMeasureMode] = useState<MeasureMode>('none');
  const [measureResult, setMeasureResult] = useState<string | null>(null);
  
  // We use refs for points to access them inside Leaflet event callbacks without stale closures
  const measurePointsRef = useRef<L.LatLng[]>([]);
  const mouseMoveRef = useRef<L.LatLng | null>(null);

  useEffect(() => {
    fixLeafletIcons();
  }, []);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([0, 0], 2);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    mapInstanceRef.current = map;
    measureLayerRef.current = L.layerGroup().addTo(map);

    // Cleanup on unmount
    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Data Layer
  useEffect(() => {
    if (!mapInstanceRef.current || !data) return;
    
    const map = mapInstanceRef.current;

    // Remove existing data layer
    if (layerRef.current) {
      map.removeLayer(layerRef.current);
    }

    // Create new GeoJSON layer
    const geoJsonLayer = L.geoJSON(data as any, {
      onEachFeature: (feature, layer) => {
        if (feature.properties) {
          // LABELING LOGIC: Use the first two attributes as a tooltip label
          const keys = Object.keys(feature.properties);
          if (keys.length > 0) {
            const labelValues = keys.slice(0, 2)
              .map(k => feature.properties[k])
              .filter(v => v !== null && v !== undefined && String(v).trim() !== '');
            
            if (labelValues.length > 0) {
              const labelText = labelValues.join(', ');
              layer.bindTooltip(labelText, {
                sticky: true,
                opacity: 0.9,
                direction: 'auto',
                className: 'font-sans text-xs font-medium'
              });
            }
          }

          const props = Object.entries(feature.properties)
            .slice(0, 8)
            .map(([key, val]) => `<strong>${key}:</strong> ${val}`)
            .join('<br/>');
          
          const extraCount = Object.keys(feature.properties).length - 8;
          const footer = extraCount > 0 ? `<br/><em>...and ${extraCount} more</em>` : '';
          
          layer.bindPopup(`<div class="text-sm font-sans">${props}${footer}</div>`);
        }
      },
      pointToLayer: (feature, latlng) => {
        return L.circleMarker(latlng, {
          radius: 6,
          fillColor: "#4f46e5", 
          color: "#fff",
          weight: 1,
          opacity: 1,
          fillOpacity: 0.8
        });
      },
      style: {
        color: "#4f46e5",
        weight: 2,
        opacity: 0.65,
        fillOpacity: 0.2
      }
    });

    geoJsonLayer.addTo(map);
    layerRef.current = geoJsonLayer;

    try {
      const bounds = geoJsonLayer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    } catch (e) {
      console.warn("Could not fit bounds", e);
    }
    
    setTimeout(() => {
        map.invalidateSize();
    }, 100);

  }, [data]);

  // --- Measurement Logic ---

  // Redraw the measurement layer
  const drawMeasurement = useCallback(() => {
    const layerGroup = measureLayerRef.current;
    if (!layerGroup) return;

    layerGroup.clearLayers();

    const points = measurePointsRef.current;
    const tempPoint = mouseMoveRef.current;
    
    // Combine committed points with the temporary moving point for preview
    const pointsToDraw = [...points];
    if (tempPoint && measureMode !== 'none') {
      pointsToDraw.push(tempPoint);
    }

    if (pointsToDraw.length === 0) return;

    // Draw Markers
    pointsToDraw.forEach((p, idx) => {
      L.circleMarker(p, {
        radius: 4,
        color: '#ea580c', // Orange-600
        fillColor: '#fff',
        fillOpacity: 1,
        weight: 2
      }).addTo(layerGroup);
    });

    // Draw Geometry
    if (measureMode === 'distance') {
      const polyline = L.polyline(pointsToDraw, {
        color: '#ea580c',
        weight: 3,
        dashArray: tempPoint ? '5, 10' : undefined
      }).addTo(layerGroup);

      // Calculate current total distance
      const dist = calculateTotalDistance(pointsToDraw);
      const text = formatDistance(dist);

      // Show tooltip on the last point (cursor or last click)
      if (pointsToDraw.length > 0) {
        const lastPoint = pointsToDraw[pointsToDraw.length - 1];
        L.marker(lastPoint, {
          icon: L.divIcon({
            className: 'bg-white px-2 py-1 rounded shadow text-xs font-bold text-orange-700 border border-orange-200 whitespace-nowrap',
            html: text,
            iconSize: undefined // auto size
          })
        }).addTo(layerGroup);
        setMeasureResult(text);
      }

    } else if (measureMode === 'area') {
      const polygon = L.polygon(pointsToDraw, {
        color: '#ea580c',
        weight: 3,
        fillColor: '#ea580c',
        fillOpacity: 0.2,
        dashArray: tempPoint ? '5, 10' : undefined
      }).addTo(layerGroup);

      // Calculate area if we have enough points (triangle min)
      if (pointsToDraw.length >= 3) {
        const area = calculateGeodesicArea(pointsToDraw);
        const text = formatArea(area);
        
        // Show tooltip at centroid or last point
        const center = polygon.getBounds().getCenter();
        L.marker(center, {
          icon: L.divIcon({
            className: 'bg-white px-2 py-1 rounded shadow text-xs font-bold text-orange-700 border border-orange-200 whitespace-nowrap',
            html: text,
            iconSize: undefined
          })
        }).addTo(layerGroup);
        setMeasureResult(text);
      }
    }
  }, [measureMode]);

  // Handle Map Interactions for Measurement
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (measureMode === 'none') return;
      measurePointsRef.current.push(e.latlng);
      drawMeasurement();
    };

    const handleMouseMove = (e: L.LeafletMouseEvent) => {
      if (measureMode === 'none') return;
      mouseMoveRef.current = e.latlng;
      drawMeasurement();
    };

    const handleDoubleClick = (e: L.LeafletMouseEvent) => {
        if (measureMode === 'none') return;
        // Finish measurement
        // Stop updating with mouse move, just keep the shape
        setMeasureMode('none');
        mouseMoveRef.current = null;
        drawMeasurement();
    };

    if (measureMode !== 'none') {
      map.getContainer().style.cursor = 'crosshair';
      map.on('click', handleClick);
      map.on('mousemove', handleMouseMove);
      map.on('dblclick', handleDoubleClick);
      map.doubleClickZoom.disable();
    } else {
      map.getContainer().style.cursor = '';
      map.doubleClickZoom.enable();
      mouseMoveRef.current = null;
      // We don't clear layers here so result persists until explicitly cleared
    }

    return () => {
      map.off('click', handleClick);
      map.off('mousemove', handleMouseMove);
      map.off('dblclick', handleDoubleClick);
      map.doubleClickZoom.enable();
    };
  }, [measureMode, drawMeasurement]);

  const startMeasure = (mode: MeasureMode) => {
    // Reset previous measurements if starting fresh
    measurePointsRef.current = [];
    mouseMoveRef.current = null;
    setMeasureResult(null);
    measureLayerRef.current?.clearLayers();
    setMeasureMode(mode);
  };

  const clearMeasure = () => {
    measurePointsRef.current = [];
    mouseMoveRef.current = null;
    setMeasureResult(null);
    setMeasureMode('none');
    measureLayerRef.current?.clearLayers();
  };

  return (
    <div className="bg-white shadow-sm rounded-xl border border-gray-200 flex flex-col h-full overflow-hidden relative">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between bg-white z-10">
        <div className="flex items-center gap-2">
          <MapIcon size={18} className="text-indigo-600" />
          <h2 className="text-lg font-bold text-gray-800">Geospatial Map</h2>
        </div>
        <div className="flex items-center gap-4">
           {measureResult && (
             <div className="hidden sm:block px-2 py-1 bg-orange-50 text-orange-700 border border-orange-200 rounded text-xs font-bold animate-fade-in">
                Result: {measureResult}
             </div>
           )}
           <div className="text-xs text-gray-500">
               {data.features.length} features
           </div>
        </div>
      </div>

      {/* Map Container */}
      <div className="flex-1 relative z-0">
        <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

        {/* Measurement Tools Overlay */}
        <div className="absolute top-4 right-4 z-[400] flex flex-col gap-2 bg-white/90 backdrop-blur-sm p-2 rounded-lg shadow-md border border-gray-200">
           <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 px-1">Measure</div>
           
           <button 
             onClick={() => startMeasure('distance')}
             className={`p-2 rounded-md transition-colors flex items-center gap-2 ${measureMode === 'distance' ? 'bg-orange-100 text-orange-700' : 'hover:bg-gray-100 text-gray-600'}`}
             title="Measure Distance (Click points, double-click to finish)"
           >
             <Ruler size={18} />
             {measureMode === 'distance' && <span className="text-xs font-bold pr-1">On</span>}
           </button>
           
           <button 
             onClick={() => startMeasure('area')}
             className={`p-2 rounded-md transition-colors flex items-center gap-2 ${measureMode === 'area' ? 'bg-orange-100 text-orange-700' : 'hover:bg-gray-100 text-gray-600'}`}
             title="Measure Area (Click points, double-click to finish)"
           >
             <Square size={18} />
             {measureMode === 'area' && <span className="text-xs font-bold pr-1">On</span>}
           </button>

           {(measurePointsRef.current.length > 0 || measureResult) && (
             <div className="h-px bg-gray-200 my-1" />
           )}

           {(measurePointsRef.current.length > 0 || measureResult) && (
             <button 
               onClick={clearMeasure}
               className="p-2 rounded-md hover:bg-red-50 text-red-500 transition-colors"
               title="Clear Measurements"
             >
               <Trash2 size={18} />
             </button>
           )}
        </div>
      </div>
      
      {measureMode !== 'none' && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[400] bg-gray-900/80 backdrop-blur text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg pointer-events-none animate-bounce-slight">
          Click to add point • Double-click to finish
        </div>
      )}
    </div>
  );
};
