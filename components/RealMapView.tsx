"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import type { BusRoute } from "@/lib/routes";
import type { RouteGeography } from "@/lib/route-geography";

type Props = {
  route: BusRoute;
  geography?: RouteGeography;
  onClose: () => void;
};

const STYLE_URL = "https://vector.openstreetmap.org/styles/shortbread/colorful.json";

export default function RealMapView({ route, geography, onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [show3d, setShow3d] = useState(true);
  const show3dRef = useRef(true);
  const [routing, setRouting] = useState(false);
  const [routeKm, setRouteKm] = useState<number | null>(null);
  const [routeMessage, setRouteMessage] = useState("");
  const [traceCoords, setTraceCoords] = useState<[number, number][] | null>(null);

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;

    const start = async () => {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;

        const startPoint: [number, number] = geography?.start ?? [90.412, 23.78];
        const endPoint: [number, number] = geography?.end ?? startPoint;
        map = new maplibre.Map({
          container: containerRef.current,
          style: STYLE_URL,
          center: startPoint,
          zoom: 12.2,
          pitch: 52,
          bearing: 0,
          maxZoom: 17,
          minZoom: 5,
          cooperativeGestures: true,
          maxTileCacheSize: 96,
          fadeDuration: 150
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ visualizePitch: true }), "top-right");
        map.addControl(new maplibre.ScaleControl({ maxWidth: 110, unit: "metric" }), "bottom-left");

        map.once("load", () => {
          if (cancelled || !map) return;

          // Shortbread contains actual OSM building footprints, but not reliable
          // per-building height tags. Use a deliberately modest stylized height.
          if (map.getSource("versatiles-shortbread")) {
            map.addLayer({
              id: "dhakar-chaka-buildings-3d",
              type: "fill-extrusion",
              source: "versatiles-shortbread",
              "source-layer": "buildings",
              minzoom: 14,
              layout: { visibility: show3dRef.current ? "visible" : "none" },
              paint: {
                "fill-extrusion-color": [
                  "interpolate", ["linear"], ["zoom"],
                  14, "#c8b9a8",
                  16, "#bcae9d"
                ],
                "fill-extrusion-height": 6,
                "fill-extrusion-base": 0,
                "fill-extrusion-opacity": 0.94,
                "fill-extrusion-vertical-gradient": true
              }
            }, "building");
            // The flat footprint fill would cover the extruded walls if left above
            // the 3D layer. Swap the two base footprint layers with the extrusion.
            if (map.getLayer("building")) map.setLayoutProperty("building", "visibility", show3dRef.current ? "none" : "visible");
            if (map.getLayer("building:outline")) map.setLayoutProperty("building:outline", "visibility", show3dRef.current ? "none" : "visible");
          }

          const startMarker = document.createElement("div");
          startMarker.className = "dc-map-marker dc-map-marker-start";
          startMarker.setAttribute("aria-label", "Journey start");
          new maplibre.Marker({ element: startMarker, anchor: "bottom" })
            .setLngLat(startPoint)
            .setPopup(new maplibre.Popup({ offset: 24 }).setText("START · " + route.from))
            .addTo(map);

          const endMarker = document.createElement("div");
          endMarker.className = "dc-map-marker dc-map-marker-end";
          endMarker.setAttribute("aria-label", "Journey destination");
          new maplibre.Marker({ element: endMarker, anchor: "bottom" })
            .setLngLat(endPoint)
            .setPopup(new maplibre.Popup({ offset: 24 }).setText("DESTINATION · " + route.to))
            .addTo(map);

          const bounds = new maplibre.LngLatBounds(startPoint, endPoint);
          map.fitBounds(bounds, {
            padding: { top: 130, right: 80, bottom: 120, left: 80 },
            maxZoom: 14.4,
            duration: 0
          });
          setLoading(false);
        });

        map.on("error", (event) => {
          if (!cancelled && !map?.isStyleLoaded()) {
            setError(event.error?.message || "Map data could not be loaded.");
            setLoading(false);
          }
        });
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Map could not be started.");
          setLoading(false);
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      map = null;
    };
  }, [route.from, route.to, geography]);

  const drawRoadRoute = (coordinates: [number, number][], distanceKm: number) => {
    const map = mapRef.current;
    if (!map || coordinates.length < 2) return;
    const data = {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "LineString" as const, coordinates }
    };
    const existing = map.getSource("dc-road-route") as unknown as { setData: (value: typeof data) => void } | undefined;
    if (existing) {
      existing.setData(data);
    } else {
      map.addSource("dc-road-route", { type: "geojson", data });
      map.addLayer({
        id: "dc-road-route-casing",
        type: "line",
        source: "dc-road-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 4, 15, 10], "line-opacity": 0.96 }
      });
      map.addLayer({
        id: "dc-road-route-line",
        type: "line",
        source: "dc-road-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#087fa8", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 2, 15, 5], "line-opacity": 0.96 }
      });
    }
    setTraceCoords(coordinates);
    setRouteKm(distanceKm);
    setRouteMessage("Road-following route loaded from OpenStreetMap road data.");
    const xs = coordinates.map((point) => point[0]);
    const ys = coordinates.map((point) => point[1]);
    const bounds: [[number, number], [number, number]] = [
      [Math.min(...xs), Math.min(...ys)],
      [Math.max(...xs), Math.max(...ys)]
    ];
    map.fitBounds(bounds, { padding: { top: 130, right: 85, bottom: 130, left: 85 }, maxZoom: 14.4, duration: 800 });
  };

  const traceRoad = async () => {
    if (!geography || routing) return;
    const cacheKey = "dc-osrm-route-" + route.id;
    const readSession = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
    const writeSession = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* caching is optional */ } };
    const cached = readSession(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as { coordinates?: [number, number][]; distanceKm?: number };
        if (Array.isArray(parsed.coordinates) && parsed.coordinates.length > 1 && Number.isFinite(parsed.distanceKm)) {
          drawRoadRoute(parsed.coordinates, parsed.distanceKm as number);
          return;
        }
      } catch {
        try { sessionStorage.removeItem(cacheKey); } catch { /* storage may be blocked */ }
      }
    }
    const lastRequest = Number(readSession("dc-osrm-last-request") || 0);
    if (Date.now() - lastRequest < 1100) {
      setRouteMessage("Please wait a moment before requesting another route.");
      return;
    }

    setRouting(true);
    setRouteMessage("Finding a drivable path along mapped roads…");
    writeSession("dc-osrm-last-request", String(Date.now()));
    try {
      const [startLng, startLat] = geography.start;
      const [endLng, endLat] = geography.end;
      const url = "https://router.project-osrm.org/route/v1/driving/" +
        startLng + "," + startLat + ";" + endLng + "," + endLat +
        "?overview=full&geometries=geojson&steps=false&alternatives=false";
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Road routing service is temporarily unavailable.");
      const result = await response.json() as {
        code?: string;
        routes?: Array<{ distance: number; geometry?: { type: string; coordinates?: [number, number][] } }>;
      };
      const first = result.routes?.[0];
      if (result.code !== "Ok" || !first?.geometry?.coordinates || first.geometry.coordinates.length < 2) {
        throw new Error("No drivable road route was returned for these two points.");
      }
      const km = Math.round((first.distance / 1000) * 10) / 10;
      const coordinates = first.geometry.coordinates;
      writeSession(cacheKey, JSON.stringify({ coordinates, distanceKm: km }));
      drawRoadRoute(coordinates, km);
    } catch (cause) {
      setRouteMessage(cause instanceof Error ? cause.message : "Could not calculate the road route.");
    } finally {
      setRouting(false);
    }
  };

  const fitJourney = () => {
    if (!mapRef.current || !geography) return;
    if (traceCoords && traceCoords.length > 1) {
      const xs = traceCoords.map((point) => point[0]);
      const ys = traceCoords.map((point) => point[1]);
      const bounds: [[number, number], [number, number]] = [
        [Math.min(...xs), Math.min(...ys)],
        [Math.max(...xs), Math.max(...ys)]
      ];
      mapRef.current.fitBounds(bounds, { padding: { top: 130, right: 85, bottom: 130, left: 85 }, maxZoom: 14.4, duration: 800 });
      return;
    }
    const bounds: [[number, number], [number, number]] = [
      [Math.min(geography.start[0], geography.end[0]), Math.min(geography.start[1], geography.end[1])],
      [Math.max(geography.start[0], geography.end[0]), Math.max(geography.start[1], geography.end[1])]
    ];
    mapRef.current.fitBounds(bounds, { padding: { top: 130, right: 80, bottom: 120, left: 80 }, maxZoom: 14.4, duration: 800 });
  };

  const focus3d = () => {
    if (!mapRef.current || !geography) return;
    setShow3d(true);
    show3dRef.current = true;
    if (mapRef.current.getLayer("dhakar-chaka-buildings-3d")) {
      mapRef.current.setLayoutProperty("dhakar-chaka-buildings-3d", "visibility", "visible");
    }
    if (mapRef.current.getLayer("building")) mapRef.current.setLayoutProperty("building", "visibility", "none");
    if (mapRef.current.getLayer("building:outline")) mapRef.current.setLayoutProperty("building:outline", "visibility", "none");
    mapRef.current.flyTo({ center: geography.start, zoom: 15.2, pitch: 62, bearing: 16, duration: 900 });
  };

  const toggle3d = () => {
    const next = !show3dRef.current;
    show3dRef.current = next;
    setShow3d(next);
    if (mapRef.current?.getLayer("dhakar-chaka-buildings-3d")) {
      mapRef.current.setLayoutProperty("dhakar-chaka-buildings-3d", "visibility", next ? "visible" : "none");
    }
    if (mapRef.current?.getLayer("building")) mapRef.current.setLayoutProperty("building", "visibility", next ? "none" : "visible");
    if (mapRef.current?.getLayer("building:outline")) mapRef.current.setLayoutProperty("building:outline", "visibility", next ? "none" : "visible");
    mapRef.current?.easeTo({ pitch: next ? 55 : 25, duration: 500 });
  };

  return (
    <section className="real-map-overlay" aria-label="Real OpenStreetMap route view">
      <header className="real-map-header">
        <div className="real-map-heading">
          <div className="real-map-kicker">REAL GEOGRAPHIC MAP · 3D BUILDING FOOTPRINTS</div>
          <h2>{route.from} <span>→</span> {route.to}</h2>
          <p>{route.city} · {route.road} · {routeKm !== null ? routeKm + " km road route" : route.distance + " km listed estimate"}</p>
          <p className="real-map-accuracy">PLACE-LEVEL START/END PINS · {geography?.confidence?.toUpperCase() ?? "APPROXIMATE"} ANCHORS</p>
        </div>
        <div className="real-map-actions">
          <button type="button" onClick={() => void traceRoad()} disabled={loading || routing || !geography}>{routing ? "TRACING…" : "TRACE ROAD"}</button>
          <button type="button" onClick={fitJourney}>FIT JOURNEY</button>
          <button type="button" onClick={focus3d}>3D CITY VIEW</button>
          <button type="button" onClick={toggle3d}>{show3d ? "HIDE 3D" : "SHOW 3D"}</button>
          <button type="button" className="real-map-close" onClick={onClose} aria-label="Close real map">×</button>
        </div>
      </header>
      <div className="real-map-canvas" ref={containerRef} />
      {loading && <div className="real-map-status">LOADING REAL STREETS, WATERWAYS AND BUILDING FOOTPRINTS…</div>}
      {error && <div className="real-map-error">Map loading failed: {error}<br />Check the internet connection and reload the map.</div>}
      {routeMessage && <div className="real-map-route-message">{routeMessage} <small>Routing uses the public OSRM demo server; it is community-operated and not guaranteed.</small></div>}
      <div className="real-map-info">
        <span><i className="dc-map-dot dc-map-dot-start" /> START</span>
        <span><i className="dc-map-dot dc-map-dot-end" /> DESTINATION</span>
        <small>Building footprints are real OSM shapes; displayed 3D height is a visual estimate.</small>
      </div>
      <div className="real-map-credit">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> ·
        <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noreferrer">ODbL</a> ·
        <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a>
      </div>
    </section>
  );
}
