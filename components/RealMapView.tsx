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
              layout: { visibility: show3d ? "visible" : "none" },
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

  const fitJourney = () => {
    if (!mapRef.current || !geography) return;
    const maplibreBounds: [[number, number], [number, number]] = [
      [Math.min(geography.start[0], geography.end[0]), Math.min(geography.start[1], geography.end[1])],
      [Math.max(geography.start[0], geography.end[0]), Math.max(geography.start[1], geography.end[1])]
    ];
    void mapRef.current.fitBounds(
      maplibreBounds,
      { padding: { top: 130, right: 80, bottom: 120, left: 80 }, maxZoom: 14.4, duration: 800 }
    );
  };

  const focus3d = () => {
    if (!mapRef.current || !geography) return;
    setShow3d(true);
    if (mapRef.current.getLayer("dhakar-chaka-buildings-3d")) {
      mapRef.current.setLayoutProperty("dhakar-chaka-buildings-3d", "visibility", "visible");
    }
    mapRef.current.flyTo({ center: geography.start, zoom: 15.2, pitch: 62, bearing: 16, duration: 900 });
  };

  const toggle3d = () => {
    const next = !show3d;
    setShow3d(next);
    if (mapRef.current?.getLayer("dhakar-chaka-buildings-3d")) {
      mapRef.current.setLayoutProperty("dhakar-chaka-buildings-3d", "visibility", next ? "visible" : "none");
    }
    mapRef.current?.easeTo({ pitch: next ? 55 : 25, duration: 500 });
  };

  return (
    <section className="real-map-overlay" aria-label="Real OpenStreetMap route view">
      <header className="real-map-header">
        <div className="real-map-heading">
          <div className="real-map-kicker">REAL GEOGRAPHIC MAP · 3D BUILDING FOOTPRINTS</div>
          <h2>{route.from} <span>→</span> {route.to}</h2>
          <p>{route.city} · {route.road} · {route.distance} km listed route estimate</p>
        </div>
        <div className="real-map-actions">
          <button type="button" onClick={fitJourney}>FIT JOURNEY</button>
          <button type="button" onClick={focus3d}>3D CITY VIEW</button>
          <button type="button" onClick={toggle3d}>{show3d ? "HIDE 3D" : "SHOW 3D"}</button>
          <button type="button" className="real-map-close" onClick={onClose} aria-label="Close real map">×</button>
        </div>
      </header>
      <div className="real-map-canvas" ref={containerRef} />
      {loading && <div className="real-map-status">LOADING REAL STREETS, WATERWAYS AND BUILDING FOOTPRINTS…</div>}
      {error && <div className="real-map-error">Map loading failed: {error}<br />Check the internet connection and reload the map.</div>}
      <div className="real-map-info">
        <span><i className="dc-map-dot dc-map-dot-start" /> START</span>
        <span><i className="dc-map-dot dc-map-dot-end" /> DESTINATION</span>
        <small>Building footprints are real OSM shapes; displayed 3D height is a visual estimate.</small>
      </div>
      <div className="real-map-credit">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> ·
        <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noreferrer">ODbL</a>
      </div>
    </section>
  );
}
