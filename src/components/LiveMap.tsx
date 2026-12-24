/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Crosshair,
  Home,
  Layers,
  LocateFixed,
  Minus,
  Navigation,
  Plus,
  Store,
} from 'lucide-react';
import type { Order } from '../shared/types.ts';

export interface RouteMeta {
  distanceText: string;
  durationText: string;
}

interface LiveMapProps {
  orders: Order[];
  focusOrderId?: string;
  heightClass?: string;
  showFleetLegend?: boolean;
  onRouteMeta?: (meta: RouteMeta) => void;
}

type LatLngPoint = { lat: number; lng: number };

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function interpolateLatLng(a: LatLngPoint, b: LatLngPoint, tRaw: number): LatLngPoint {
  const t = Math.max(0, Math.min(1, tRaw));
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + (b.lng - a.lng) * t,
  };
}

function serializePt(pt: LatLngPoint): string {
  return `${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}`;
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '';
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatDuration(millis: number): string {
  if (!Number.isFinite(millis) || millis <= 0) return '';
  const mins = Math.max(1, Math.round(millis / 60000));
  return `${mins} min`;
}

function RouteLayer({
  order,
  riderPos,
  onMeta,
}: {
  order: Order;
  riderPos: LatLngPoint;
  onMeta?: (meta: RouteMeta) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const fallbackLineRef = useRef<google.maps.Polyline | null>(null);
  const progressLineRef = useRef<google.maps.Polyline | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);
  const onMetaRef = useRef(onMeta);
  const didFitRef = useRef<string | null>(null);

  useEffect(() => {
    onMetaRef.current = onMeta;
  });

  const originKey = serializePt({ lat: order.storeLat, lng: order.storeLng });
  const destKey = serializePt({ lat: order.deliveryAddress.lat, lng: order.deliveryAddress.lng });
  const requestKey = `${order.id}:${originKey}->${destKey}`;

  // Fit bounds once per focused order so user can freely pan/zoom after
  useEffect(() => {
    if (!map || didFitRef.current === order.id) return;
    didFitRef.current = order.id;
    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat: order.storeLat, lng: order.storeLng });
    bounds.extend({ lat: order.deliveryAddress.lat, lng: order.deliveryAddress.lng });
    if (order.partnerId && order.status !== 'DELIVERED') {
      bounds.extend(riderPos);
    }
    map.fitBounds(bounds, { top: 64, right: 64, bottom: 72, left: 64 });
  }, [map, order.id, order.storeLat, order.storeLng, order.deliveryAddress.lat, order.deliveryAddress.lng, order.partnerId, order.status, riderPos]);

  // Draw live progress line from store to rider
  useEffect(() => {
    if (!map) return;
    if (progressLineRef.current) {
      progressLineRef.current.setMap(null);
    }
    if ((order.routeProgress || 0) > 0) {
      progressLineRef.current = new google.maps.Polyline({
        map,
        path: [
          { lat: order.storeLat, lng: order.storeLng },
          riderPos,
        ],
        strokeColor: '#7C3AED',
        strokeOpacity: 0.9,
        strokeWeight: 5,
        zIndex: 4,
      });
    }
    return () => {
      progressLineRef.current?.setMap(null);
      progressLineRef.current = null;
    };
  }, [map, order.storeLat, order.storeLng, order.routeProgress, riderPos.lat, riderPos.lng]);

  // Modern Routes API computation via useMapsLibrary('routes') -> Route.computeRoutes()
  useEffect(() => {
    if (!map) return;

    const clearPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      fallbackLineRef.current?.setMap(null);
      fallbackLineRef.current = null;
    };

    const drawGeodesicFallback = () => {
      fallbackLineRef.current?.setMap(null);
      fallbackLineRef.current = new google.maps.Polyline({
        map,
        path: [
          { lat: order.storeLat, lng: order.storeLng },
          { lat: order.deliveryAddress.lat, lng: order.deliveryAddress.lng },
        ],
        geodesic: true,
        strokeColor: '#5B21B6',
        strokeOpacity: 0.45,
        strokeWeight: 4,
        icons: [
          {
            icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.75, scale: 3 },
            offset: '0',
            repeat: '16px',
          },
        ],
        zIndex: 2,
      });
    };

    if (!routesLib) {
      drawGeodesicFallback();
      return () => clearPolylines();
    }

    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearPolylines();
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: order.storeLat, lng: order.storeLng },
        destination: { lat: order.deliveryAddress.lat, lng: order.deliveryAddress.lng },
        travelMode: google.maps.TravelMode.DRIVING,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then((res) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        const route = res.routes?.[0];
        if (!route) {
          drawGeodesicFallback();
          return;
        }
        const lines = route.createPolylines({
          polylineOptions: {
            strokeColor: '#5B21B6',
            strokeOpacity: 0.65,
            strokeWeight: 5,
          },
        });
        lines.forEach((line) => line.setMap(map));
        polylinesRef.current = lines;

        if (route.viewport) {
          map.fitBounds(route.viewport, { top: 64, right: 64, bottom: 72, left: 64 });
        }

        const dist = route.distanceMeters ? formatDistance(route.distanceMeters) : '';
        const dur = route.durationMillis ? formatDuration(route.durationMillis) : '';
        if (dist || dur) {
          onMetaRef.current?.({ distanceText: dist, durationText: dur });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        const msg = String(err ?? '');
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        drawGeodesicFallback();
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, requestKey, order.storeLat, order.storeLng, order.deliveryAddress.lat, order.deliveryAddress.lng]);

  return null;
}

function InteractiveMapControls({
  orders,
  focusOrderId,
  mapType,
  onToggleMapType,
  onUserLocation,
}: {
  orders: Order[];
  focusOrderId?: string;
  mapType: 'roadmap' | 'hybrid';
  onToggleMapType: () => void;
  onUserLocation: (pt: LatLngPoint) => void;
}) {
  const map = useMap();
  const [locating, setLocating] = useState(false);

  const handleFit = useCallback(() => {
    if (!map || orders.length === 0) return;
    const targetList = focusOrderId ? orders.filter((o) => o.id === focusOrderId) : orders;
    const bounds = new google.maps.LatLngBounds();
    targetList.forEach((o) => {
      bounds.extend({ lat: o.storeLat, lng: o.storeLng });
      bounds.extend({ lat: o.deliveryAddress.lat, lng: o.deliveryAddress.lng });
    });
    map.fitBounds(bounds, { top: 64, right: 64, bottom: 72, left: 64 });
  }, [map, orders, focusOrderId]);

  const handleZoom = (delta: number) => {
    if (!map) return;
    const current = map.getZoom() ?? 14;
    map.setZoom(Math.max(3, Math.min(20, current + delta)));
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation || !map) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onUserLocation(pt);
        map.panTo(pt);
        map.setZoom(15);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { timeout: 8000 },
    );
  };

  return (
    <div className="absolute right-4 bottom-4 z-10 flex flex-col gap-2">
      <button
        type="button"
        onClick={onToggleMapType}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E5F2] bg-white/95 text-[#191622] shadow-md backdrop-blur-sm transition-colors hover:bg-[#5B21B6] hover:text-white"
        aria-label="Toggle satellite map"
        title={mapType === 'roadmap' ? 'Satellite view' : 'Map view'}
      >
        <Layers className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={handleLocateMe}
        disabled={locating}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E5F2] bg-white/95 text-[#191622] shadow-md backdrop-blur-sm transition-colors hover:bg-[#5B21B6] hover:text-white disabled:opacity-60"
        aria-label="Center on my location"
        title="My location"
      >
        <LocateFixed className={`h-4 w-4 ${locating ? 'animate-pulse text-[#5B21B6]' : ''}`} />
      </button>
      <div className="flex flex-col overflow-hidden rounded-xl border border-[#E8E5F2] bg-white/95 shadow-md backdrop-blur-sm">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          className="flex h-9 w-9 items-center justify-center border-b border-[#E8E5F2] text-[#191622] hover:bg-[#F8F7FC]"
          aria-label="Zoom in map"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          className="flex h-9 w-9 items-center justify-center border-b border-[#E8E5F2] text-[#191622] hover:bg-[#F8F7FC]"
          aria-label="Zoom out map"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleFit}
          className="flex h-9 w-9 items-center justify-center text-[#191622] hover:bg-[#F8F7FC]"
          aria-label="Reset map view to route"
          title="Fit route"
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function GoogleLiveMapInner({
  orders,
  focusOrderId,
  heightClass = 'h-[380px]',
  showFleetLegend = false,
  onRouteMeta,
}: LiveMapProps) {
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [routeMeta, setRouteMeta] = useState<RouteMeta | null>(null);
  const [activeInfo, setActiveInfo] = useState<{
    id: string;
    position: LatLngPoint;
    title: string;
    subtitle: string;
    badge: string;
  } | null>(null);
  const [userPos, setUserPos] = useState<LatLngPoint | null>(null);

  const visibleOrders = useMemo(() => {
    if (focusOrderId) {
      const target = orders.find((o) => o.id === focusOrderId);
      return target ? [target] : [];
    }
    return orders.slice(0, 6);
  }, [orders, focusOrderId]);

  const primaryOrder = visibleOrders[0];
  const defaultCenter: LatLngPoint = primaryOrder
    ? {
        lat: (primaryOrder.storeLat + primaryOrder.deliveryAddress.lat) / 2,
        lng: (primaryOrder.storeLng + primaryOrder.deliveryAddress.lng) / 2,
      }
    : { lat: 13.0418, lng: 80.2341 };

  const handleMeta = useCallback(
    (meta: RouteMeta) => {
      setRouteMeta(meta);
      onRouteMeta?.(meta);
    },
    [onRouteMeta],
  );

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-[#E8E5F2] bg-[#F1EFF8] shadow-sm ${heightClass}`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={defaultCenter}
        defaultZoom={14}
        gestureHandling="greedy"
        disableDefaultUI
        mapTypeId={mapType}
        internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
        className="h-full w-full"
      >
        {visibleOrders.map((order) => {
          const storePt: LatLngPoint = { lat: order.storeLat, lng: order.storeLng };
          const dropPt: LatLngPoint = {
            lat: order.deliveryAddress.lat,
            lng: order.deliveryAddress.lng,
          };
          const riderPt = interpolateLatLng(storePt, dropPt, (order.routeProgress || 0) / 100);

          return (
            <div key={order.id}>
              {focusOrderId === order.id && (
                <RouteLayer order={order} riderPos={riderPt} onMeta={handleMeta} />
              )}

              {/* Store pickup marker */}
              <AdvancedMarker
                position={storePt}
                title={`Pickup: ${order.storeName}`}
                onClick={() =>
                  setActiveInfo({
                    id: `store-${order.id}`,
                    position: storePt,
                    title: order.storeName,
                    subtitle: order.storeAddress,
                    badge: 'Pickup Store',
                  })
                }
              >
                <div className="flex flex-col items-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-[#191622] text-[#D9F99D] shadow-lg transition-transform hover:scale-110">
                    <Store className="h-4 w-4" />
                  </div>
                  <span className="mt-1 rounded-md border border-[#E8E5F2] bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#191622] shadow-sm">
                    {order.storeName.length > 16 ? `${order.storeName.slice(0, 15)}…` : order.storeName}
                  </span>
                </div>
              </AdvancedMarker>

              {/* Drop-off marker */}
              <AdvancedMarker
                position={dropPt}
                title={`Drop-off: ${order.deliveryAddress.line1}`}
                onClick={() =>
                  setActiveInfo({
                    id: `drop-${order.id}`,
                    position: dropPt,
                    title: `${order.deliveryAddress.label} · Drop-off`,
                    subtitle: order.deliveryAddress.line1,
                    badge: `OTP ${order.deliveryOtp}`,
                  })
                }
              >
                <div className="flex flex-col items-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-[#16A34A] text-white shadow-lg transition-transform hover:scale-110">
                    <Home className="h-4 w-4" />
                  </div>
                  <span className="mt-1 rounded-md border border-[#16A34A]/25 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#16A34A] shadow-sm">
                    {order.deliveryAddress.label}
                  </span>
                </div>
              </AdvancedMarker>

              {/* Live Rider marker */}
              {(order.partnerId || order.routeProgress > 0) && order.status !== 'DELIVERED' && (
                <AdvancedMarker
                  position={riderPt}
                  zIndex={10}
                  title={order.partnerName || 'KIKO Delivery Partner'}
                  onClick={() =>
                    setActiveInfo({
                      id: `rider-${order.id}`,
                      position: riderPt,
                      title: order.partnerName || 'KIKO Express Rider',
                      subtitle: order.partnerVehicle || 'On the way to your address',
                      badge: `${order.routeProgress || 0}% complete`,
                    })
                  }
                >
                  <div className="relative flex h-12 w-12 items-center justify-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#7C3AED]/30" />
                    <div className="relative flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[#D9F99D] bg-[#5B21B6] text-white shadow-xl">
                      <Bike className="h-4 w-4" />
                    </div>
                  </div>
                </AdvancedMarker>
              )}
            </div>
          );
        })}

        {/* User live GPS marker when tapped */}
        {userPos && (
          <AdvancedMarker position={userPos} title="Your current location">
            <div className="flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-white bg-[#2563EB] shadow-md ring-4 ring-[#2563EB]/25" />
          </AdvancedMarker>
        )}

        {activeInfo && (
          <InfoWindow
            position={activeInfo.position}
            pixelOffset={[0, -40]}
            onCloseClick={() => setActiveInfo(null)}
          >
            <div className="min-w-[160px] p-1 font-sans text-[#191622]">
              <span className="inline-block rounded bg-[#5B21B6]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#5B21B6]">
                {activeInfo.badge}
              </span>
              <p className="mt-1 text-xs font-extrabold">{activeInfo.title}</p>
              <p className="mt-0.5 text-[11px] text-[#777386]">{activeInfo.subtitle}</p>
            </div>
          </InfoWindow>
        )}

        <InteractiveMapControls
          orders={visibleOrders}
          focusOrderId={focusOrderId}
          mapType={mapType}
          onToggleMapType={() => setMapType((m) => (m === 'roadmap' ? 'hybrid' : 'roadmap'))}
          onUserLocation={setUserPos}
        />
      </GoogleMap>

      {/* Top-left live status overlay */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2.5 rounded-xl border border-[#E8E5F2] bg-white/95 px-3.5 py-2 shadow-md backdrop-blur-sm">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#16A34A] opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
        </span>
        <div className="text-xs font-semibold text-[#191622]">
          {focusOrderId && primaryOrder ? (
            primaryOrder.status === 'DELIVERED' ? (
              <span>Delivered at destination</span>
            ) : (
              <span className="flex flex-wrap items-center gap-1.5">
                <Navigation className="h-3 w-3 text-[#5B21B6]" />
                <span>
                  {routeMeta?.durationText || `ETA ${primaryOrder.estimatedMinutes} min`}
                  {routeMeta?.distanceText ? ` · ${routeMeta.distanceText}` : ''}
                </span>
                <span className="text-[#777386]">({primaryOrder.routeProgress || 0}%)</span>
              </span>
            )
          ) : (
            <span>{visibleOrders.length} active route{visibleOrders.length === 1 ? '' : 's'} live</span>
          )}
        </div>
      </div>

      {/* Bottom-left legend */}
      {showFleetLegend && (
        <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden sm:flex items-center gap-4 rounded-xl border border-[#E8E5F2] bg-white/95 px-3.5 py-2 text-xs text-[#777386] shadow-md backdrop-blur-sm">
          <span className="flex items-center gap-1.5 font-medium"><Store className="h-3.5 w-3.5 text-[#191622]" /> Pickup</span>
          <span className="flex items-center gap-1.5 font-medium"><Bike className="h-3.5 w-3.5 text-[#5B21B6]" /> Partner</span>
          <span className="flex items-center gap-1.5 font-medium"><Home className="h-3.5 w-3.5 text-[#16A34A]" /> Drop-off</span>
        </div>
      )}
    </div>
  );
}

export function LiveMap(props: LiveMapProps) {
  if (!MAPS_API_KEY) {
    return (
      <div className={`relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E8E5F2] bg-[#F1EFF8] p-6 text-center ${props.heightClass || 'h-[380px]'}`}>
        <div>
          <p className="font-display text-sm font-bold text-[#191622]">Interactive Google Map unavailable</p>
          <p className="mt-1 text-xs text-[#777386]">Configure VITE_GOOGLE_MAPS_API_KEY to enable live map tracking.</p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['marker', 'routes']}
      language="en"
      region="IN"
    >
      <GoogleLiveMapInner {...props} />
    </APIProvider>
  );
}
