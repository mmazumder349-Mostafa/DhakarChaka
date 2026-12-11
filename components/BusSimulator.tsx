"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ROUTES } from "@/lib/routes";
import { stepBusPhysics, type VehicleState } from "@/lib/vehicle-physics";
import { updateTraffic, hasPlayerCollision, type TrafficVehicle } from "@/lib/traffic-ai";
import { environmentPalette, type Weather, type TimeOfDay } from "@/lib/environment";
import { GARAGE_BUSES, loadProgress, saveProgress, rewardForTrip, type DriverProgress } from "@/lib/progression";
import { BusAudio } from "@/lib/audio";
import { ROUTE_GEOGRAPHY } from "@/lib/route-geography";
import RealMapView from "@/components/RealMapView";
import PWAInstallControl from "@/components/PWAInstallControl";

type Quality = "LOW" | "MEDIUM" | "HIGH" | "ULTRA";
type Traffic = "LOW" | "MEDIUM" | "HIGH";
type CameraMode = "CHASE" | "COCKPIT";

function readBrowserSetting(key: string): string | null {
  try { return typeof window === "undefined" ? null : window.localStorage.getItem(key); }
  catch { return null; }
}

function writeBrowserSetting(key: string, value: string) {
  try { if (typeof window !== "undefined") window.localStorage.setItem(key, value); }
  catch { /* Device settings are optional; the game remains playable. */ }
}

export default function BusSimulator() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<{ speed: number; steer: number; distance: number; running: boolean; camera: CameraMode; x: number } | null>(null);
  const [quality, setQuality] = useState<Quality>("ULTRA");
  const [traffic, setTraffic] = useState<Traffic>("MEDIUM");
  const [camera, setCamera] = useState<CameraMode>("CHASE");
  const [routeId, setRouteId] = useState(ROUTES[0].id);
  const [speed, setSpeed] = useState(0);
  const [rpm, setRpm] = useState(650);
  const [gear, setGear] = useState(0);
  const [damage, setDamage] = useState(0);
  const [weather, setWeather] = useState<Weather>("CLEAR");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("DAY");
  const [distance, setDistance] = useState(0);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);
  const [realMapOpen, setRealMapOpen] = useState(false);
  const [progress, setProgress] = useState<DriverProgress>({ coins: 0, trips: 0, xp: 0, selectedBus: "classic", ownedBusIds: ["classic"] });
  const [passengers, setPassengers] = useState(8);
  const [routeReached, setRouteReached] = useState(false);
  const audioRef = useRef<BusAudio | null>(null);
  const physicsRef = useRef<VehicleState | null>(null);
  const routeReachedRef = useRef(false);
  const pausedBeforeMapRef = useRef(false);
  const [driverName, setDriverName] = useState("Guest Driver");
  const [bestScore, setBestScore] = useState(0);
  const [notice, setNotice] = useState("ENGINE READY · START YOUR JOURNEY");
  const keys = useRef<Record<string, boolean>>({});
  const pausedRef = useRef(paused);
  const realMapOpenRef = useRef(realMapOpen);
  const cameraRef = useRef(camera);
  pausedRef.current = paused;
  realMapOpenRef.current = realMapOpen;
  cameraRef.current = camera;
  const selectedRoute = ROUTES.find((route) => route.id === routeId) ?? ROUTES[0];
  const selectedBus = GARAGE_BUSES.find((bus) => bus.id === progress.selectedBus) ?? GARAGE_BUSES[0];
  const routeProgress = Math.min(100, Math.round((distance / selectedRoute.distance) * 100));

  useEffect(() => {
    const audio = new BusAudio();
    audioRef.current = audio;
    return () => { audio.dispose(); audioRef.current = null; };
  }, []);

  useEffect(() => {
    setProgress(loadProgress());
    const savedName = readBrowserSetting("dc-driver");
    const savedBest = Number(readBrowserSetting("dc-best") || 0);
    const savedQuality = readBrowserSetting("dc-quality");
    const savedTraffic = readBrowserSetting("dc-traffic");
    const savedCamera = readBrowserSetting("dc-camera");
    if (savedName) setDriverName(savedName);
    if (Number.isFinite(savedBest)) setBestScore(savedBest);
    if (savedQuality === "LOW" || savedQuality === "MEDIUM" || savedQuality === "HIGH" || savedQuality === "ULTRA") setQuality(savedQuality);
    if (savedTraffic === "LOW" || savedTraffic === "MEDIUM" || savedTraffic === "HIGH") setTraffic(savedTraffic);
    if (savedCamera === "CHASE" || savedCamera === "COCKPIT") setCamera(savedCamera);
  }, []);

  useEffect(() => {
    writeBrowserSetting("dc-quality", quality);
    writeBrowserSetting("dc-traffic", traffic);
    writeBrowserSetting("dc-camera", camera);
  }, [quality, traffic, camera]);

  const resetDrive = useCallback(() => {
    keys.current = {};
    if (gameRef.current) {
      gameRef.current.speed = 0;
      gameRef.current.distance = 0;
      gameRef.current.steer = 0;
    }
    if (physicsRef.current) {
      physicsRef.current.speedKmh = 0;
      physicsRef.current.steering = 0;
      physicsRef.current.lateralPosition = 0;
      physicsRef.current.engineRpm = 650;
      physicsRef.current.gear = 0;
      physicsRef.current.damage = 0;
    }
    routeReachedRef.current = false;
    setRouteReached(false);
    setSpeed(0);
    setDistance(0);
    setPaused(false);
    setNotice("TRIP RESET · DRIVE SAFE");
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    const palette = environmentPalette(timeOfDay, weather);
    scene.background = new THREE.Color(palette.sky);
    scene.fog = new THREE.Fog(palette.fog, palette.fogNear, palette.fogFar);

    const camera3d = new THREE.PerspectiveCamera(62, host.clientWidth / host.clientHeight, 0.1, 500);
    camera3d.position.set(0, 5.2, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false });
    const pixelRatioLimit = quality === "LOW" ? 1 : quality === "MEDIUM" ? 1.25 : quality === "HIGH" ? 1.75 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatioLimit));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = quality === "HIGH" || quality === "ULTRA";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.info.autoReset = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = timeOfDay === "NIGHT" ? 1.12 : 1.08;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xd9efff, 0x65734e, palette.ambient));
    const sun = new THREE.DirectionalLight(timeOfDay === "NIGHT" ? 0x91aee8 : 0xfff0d6, palette.sun);
    sun.position.set(-35, 55, 25);
    sun.castShadow = renderer.shadowMap.enabled;
    sun.shadow.mapSize.set(quality === "ULTRA" ? 4096 : quality === "HIGH" ? 2048 : 1024, quality === "ULTRA" ? 4096 : quality === "HIGH" ? 2048 : 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 180;
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    const mat = (color: number, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
    const makeSurfaceTexture = (baseColor: number, repeatX: number, repeatY: number, density: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = new THREE.Color(baseColor).getStyle();
        context.fillRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < density; i++) {
          context.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.075)" : "rgba(0,0,0,0.09)";
          const size = 1 + Math.random() * 2;
          context.fillRect(Math.random() * 256, Math.random() * 256, size, size);
        }
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return texture;
    };
    const roadTexture = makeSurfaceTexture(palette.road, 2, 28, 1900);
    const groundTexture = makeSurfaceTexture(0x718b58, 12, 22, 1100);
    const asphalt = new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTexture, roughness: palette.roadRoughness, metalness: palette.roadMetalness });
    const concrete = mat(0x969b96);
    const grass = new THREE.MeshStandardMaterial({ color: 0xffffff, map: groundTexture, roughness: 1 });
    const white = mat(0xe9ece9, 0.82);
    const yellow = mat(0xf4c542, 0.68);

    const skyGeometry = new THREE.SphereGeometry(240, 24, 16);
    const skyPositions = skyGeometry.attributes.position as THREE.BufferAttribute;
    const skyColors: number[] = [];
    const skyTop = new THREE.Color(timeOfDay === "NIGHT" ? 0x111d38 : timeOfDay === "SUNSET" ? 0x64516f : 0x347da5);
    const skyHorizon = new THREE.Color(timeOfDay === "NIGHT" ? 0x78899a : timeOfDay === "SUNSET" ? 0xf0a070 : 0xd8e9ec);
    for (let i = 0; i < skyPositions.count; i++) {
      const blend = THREE.MathUtils.smoothstep(skyPositions.getY(i), -12, 145);
      const color = skyHorizon.clone().lerp(skyTop, blend);
      skyColors.push(color.r, color.g, color.b);
    }
    skyGeometry.setAttribute("color", new THREE.Float32BufferAttribute(skyColors, 3));
    const skyDome = new THREE.Mesh(
      skyGeometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })
    );
    skyDome.frustumCulled = false;
    scene.add(skyDome);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 360), asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -150);
    road.receiveShadow = true;
    scene.add(road);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 420), grass);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.13, -150);
    scene.add(ground);

    const addBox = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = renderer.shadowMap.enabled;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Road shoulders, sidewalks and lane markings.
    addBox(scene, 1.4, 0.22, 360, concrete, -9.7, 0.05, -150);
    addBox(scene, 1.4, 0.22, 360, concrete, 9.7, 0.05, -150);
    for (const x of [-8.9, 8.9]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 360), white);
      edge.position.set(x, 0.025, -150);
      scene.add(edge);
    }
    addBox(scene, 0.12, 0.035, 360, yellow, -0.12, 0.035, -150);
    addBox(scene, 0.12, 0.035, 360, yellow, 0.12, 0.035, -150);
    const roadDashes: THREE.Mesh[] = [];
    for (const x of [-3, 3]) {
      for (let z = 24; z > -330; z -= 13) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 6), white);
        dash.position.set(x, 0.035, z);
        scene.add(dash);
        roadDashes.push(dash);
      }
    }

    // Repeating city blocks create depth without expensive imported assets.
    const buildings: THREE.Group[] = [];
    const cityPalettes: Record<string, number[]> = {
      Dhaka: [0xb7b0a4, 0x9baeb2, 0xd1c6b2, 0x7e9292, 0xc3a7a0],
      Chattogram: [0xb8c0bd, 0x9aa6ad, 0xc8b89e, 0x7d9290, 0xb2b9bd],
      Feni: [0xc7b99d, 0x8fa69a, 0xd8cdb8, 0x9aada2, 0xbca68b],
      Sylhet: [0xb9c2a7, 0x91a89a, 0xd2cbb4, 0x849b89, 0xb4b9a0],
      Rajshahi: [0xc6b69d, 0xa8a79a, 0xd6c6ac, 0x929b8b, 0xb5a28e],
      Khulna: [0xb5b9aa, 0x91a69d, 0xc6bda5, 0x81968a, 0xaab6ac]
    };
    const buildingColors = cityPalettes[selectedRoute.city] ?? [0xc6b9a1, 0x9aa9ad, 0xd0c6b2, 0x8f9c91, 0xb9a3a0];
    const facadeCanvas = document.createElement("canvas");
    facadeCanvas.width = 128;
    facadeCanvas.height = 128;
    const facadeContext = facadeCanvas.getContext("2d");
    if (facadeContext) {
      facadeContext.fillStyle = "#f5f4ed";
      facadeContext.fillRect(0, 0, 128, 128);
      for (let row = 0; row < 5; row++) {
        for (let column = 0; column < 4; column++) {
          const x = 9 + column * 30;
          const y = 8 + row * 24;
          facadeContext.fillStyle = row % 3 === 0 ? "#385b70" : "#29495f";
          facadeContext.fillRect(x, y, 17, 14);
          facadeContext.fillStyle = "rgba(190,226,237,0.42)";
          facadeContext.fillRect(x + 2, y + 2, 13, 2);
          facadeContext.fillStyle = "rgba(235,241,232,0.75)";
          facadeContext.fillRect(x + 7, y, 2, 14);
        }
      }
      facadeContext.fillStyle = "rgba(255,255,255,0.55)";
      for (let y = 22; y < 128; y += 24) facadeContext.fillRect(0, y, 128, 2);
    }
    const facadeTexture = new THREE.CanvasTexture(facadeCanvas);
    facadeTexture.colorSpace = THREE.SRGBColorSpace;
    facadeTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    for (let i = 0; i < 42; i++) {
      const group = new THREE.Group();
      const z = 18 - i * 8.7;
      for (const side of [-1, 1]) {
        const height = 5 + ((i * 7 + (side === 1 ? 3 : 0)) % 11);
        const width = 4.2 + (i % 3) * 1.2;
        const facadeMaterial = new THREE.MeshStandardMaterial({
          color: buildingColors[(i + (side === 1 ? 2 : 0)) % buildingColors.length],
          map: facadeTexture,
          roughness: 0.86
        });
        const buildingRoofMaterial = mat(0xa9a59a, 0.95);
        const building = new THREE.Mesh(
          new THREE.BoxGeometry(width, height, 5.5),
          [facadeMaterial, facadeMaterial, buildingRoofMaterial, buildingRoofMaterial, facadeMaterial, facadeMaterial]
        );
        building.position.set(side * (13.3 + (i % 2) * 2), height / 2, z + (side * (i % 4)));
        building.castShadow = renderer.shadowMap.enabled;
        building.receiveShadow = true;
        group.add(building);
        if (quality === "HIGH" || quality === "ULTRA") {
          const windowMat = mat(0x526a78, 0.45);
          for (let floor = 1; floor < Math.floor(height / 2); floor++) {
            for (let col = -1; col <= 1; col++) {
              const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.06), windowMat);
              win.position.set(col * 1.1, floor * 1.55, side * 2.78);
              building.add(win);
            }
          }
        }
      }
      buildings.push(group);
      scene.add(group);
    }

    // Roadside trees.
    const trunkMat = mat(0x70543b);
    const leafMat = mat(0x3f7048);
    const roadsideTrees: THREE.Group[] = [];
    for (let i = 0; i < 34; i++) {
      for (const side of [-1, 1]) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.8, 6), trunkMat);
        trunk.position.y = 0.9;
        tree.add(trunk);
        const crown = new THREE.Mesh(new THREE.SphereGeometry(1.05, 7, 6), leafMat);
        crown.position.y = 2.25;
        tree.add(crown);
        tree.position.set(side * (11.3 + (i % 3)), 0, 16 - i * 11);
        scene.add(tree);
        roadsideTrees.push(tree);
      }
    }

    // Detailed Bangladesh intercity coach body, cabin glazing and exterior trim.
    const bus = new THREE.Group();
    const bodyMat = mat(selectedBus.color, 0.38);
    const lowerBodyMat = mat(0x152a38, 0.52);
    const trimMat = mat(0xe9edf0, 0.38);
    const accentMat = mat(0xf0c542, 0.42);
    const darkMat = mat(0x101a22, 0.68);
    const glass = new THREE.MeshStandardMaterial({
      color: 0x173b4a, roughness: 0.2, metalness: 0.18, transparent: true, opacity: 0.56
    });
    const blackGlass = new THREE.MeshStandardMaterial({ color: 0x0a1821, roughness: 0.25, metalness: 0.12 });
    const chrome = mat(0xb8c4c8, 0.28);
    const wheelMeshes: THREE.Mesh[] = [];

    // Strong chassis, lower luggage panels and long-distance coach proportions.
    addBox(bus, 3.02, 0.48, 7.72, darkMat, 0, 0.66, 0);
    addBox(bus, 3.08, 1.12, 7.48, bodyMat, 0, 1.42, 0);
    addBox(bus, 3.10, 0.22, 7.45, lowerBodyMat, 0, 0.98, 0);
    addBox(bus, 3.13, 0.12, 7.52, accentMat, 0, 1.98, 0);
    addBox(bus, 3.08, 0.12, 7.55, bodyMat, 0, 3.35, 0);

    // The side window band is separated into individual panes with proper pillars.
    for (const side of [-1, 1]) {
      addBox(bus, 0.075, 0.19, 7.35, trimMat, side * 1.55, 3.27, 0);
      addBox(bus, 0.075, 0.13, 7.38, accentMat, side * 1.56, 2.04, 0);
      const windowCenters = [-2.82, -1.72, -0.62, 0.48, 1.58, 2.68];
      for (const z of windowCenters) {
        addBox(bus, 0.055, 0.96, 0.91, glass, side * 1.555, 2.68, z);
        addBox(bus, 0.07, 1.03, 0.075, bodyMat, side * 1.57, 2.68, z - 0.49);
        addBox(bus, 0.07, 1.03, 0.075, bodyMat, side * 1.57, 2.68, z + 0.49);
      }
      addBox(bus, 0.075, 0.10, 7.40, trimMat, side * 1.57, 3.18, 0);
      addBox(bus, 0.075, 0.09, 7.40, lowerBodyMat, side * 1.57, 2.17, 0);

      // Passenger door, grab handle and side marker lamps.
      addBox(bus, 0.045, 1.10, 0.72, bodyMat, side * 1.575, 1.48, 1.95);
      addBox(bus, 0.06, 0.07, 0.07, chrome, side * 1.61, 1.55, 2.12);
      addBox(bus, 0.045, 0.12, 0.28, mat(0xffd36a, 0.36), side * 1.59, 1.32, -3.42);
      addBox(bus, 0.045, 0.12, 0.28, mat(0xff514d, 0.36), side * 1.59, 1.32, 3.42);

      // Coach wheels with sidewalls and metal hubs.
      for (const z of [-2.45, 2.35]) {
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.38, 18), darkMat);
        tyre.rotation.z = Math.PI / 2;
        tyre.position.set(side * 1.57, 0.62, z);
        bus.add(tyre);
        wheelMeshes.push(tyre);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.405, 16), chrome);
        rim.rotation.z = Math.PI / 2;
        rim.position.copy(tyre.position);
        bus.add(rim);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 12), darkMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.copy(tyre.position);
        bus.add(hub);
      }

      // Large side mirrors on sturdy arms.
      addBox(bus, 0.10, 0.09, 0.65, darkMat, side * 1.60, 2.78, 3.36);
      addBox(bus, 0.14, 0.42, 0.16, darkMat, side * 1.73, 2.83, 3.54);
      addBox(bus, 0.08, 0.30, 0.12, chrome, side * 1.81, 2.84, 3.55);
    }

    // Front and rear glass, roof, destination display and actual coach details.
    addBox(bus, 2.58, 1.00, 0.065, glass, 0, 2.72, 3.79);
    addBox(bus, 2.58, 0.84, 0.065, glass, 0, 2.68, -3.79);
    addBox(bus, 0.075, 1.04, 0.08, bodyMat, 0, 2.70, 3.82);
    addBox(bus, 0.075, 0.88, 0.08, bodyMat, 0, 2.68, -3.82);
    addBox(bus, 3.10, 0.18, 7.52, trimMat, 0, 3.48, 0);
    addBox(bus, 2.30, 0.10, 1.12, darkMat, 0, 3.62, -0.85);
    for (const x of [-0.66, 0.66]) {
      addBox(bus, 0.84, 0.22, 1.65, lowerBodyMat, x, 3.68, -0.88);
      addBox(bus, 0.62, 0.035, 1.25, chrome, x, 3.805, -0.88);
    }
    // Front destination board.
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 640;
    signCanvas.height = 160;
    const signContext = signCanvas.getContext("2d");
    if (signContext) {
      signContext.fillStyle = "#082b35";
      signContext.fillRect(0, 0, 640, 160);
      signContext.fillStyle = "#f6d76b";
      signContext.font = "bold 38px sans-serif";
      signContext.textAlign = "center";
      signContext.fillText(selectedRoute.city.toUpperCase(), 320, 52);
      signContext.fillStyle = "#ffffff";
      signContext.font = "bold 48px sans-serif";
      signContext.fillText(selectedRoute.from + "  →  " + selectedRoute.to, 320, 115);
    }
    const routeSignTexture = new THREE.CanvasTexture(signCanvas);
    routeSignTexture.colorSpace = THREE.SRGBColorSpace;
    const routeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 0.58),
      new THREE.MeshBasicMaterial({ map: routeSignTexture })
    );
    routeSign.position.set(0, 3.18, 3.835);
    bus.add(routeSign);

    // Realistic front fascia: bumper, grille slats, headlamps and indicators.
    addBox(bus, 2.78, 0.24, 0.16, lowerBodyMat, 0, 0.91, 3.86);
    addBox(bus, 1.18, 0.56, 0.055, blackGlass, 0, 1.48, 3.86);
    for (let i = 0; i < 7; i++) addBox(bus, 1.12, 0.026, 0.025, chrome, 0, 1.25 + i * 0.075, 3.90);
    const headlampMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d2,
      emissive: 0xffd77d,
      emissiveIntensity: timeOfDay === "NIGHT" ? 2.3 : 0.28,
      roughness: 0.24
    });
    const tailLampMat = new THREE.MeshStandardMaterial({ color: 0xff3939, emissive: 0xb40d0d, emissiveIntensity: timeOfDay === "NIGHT" ? 1.2 : 0.12 });
    for (const x of [-1.08, 1.08]) {
      addBox(bus, 0.54, 0.32, 0.075, darkMat, x, 1.46, 3.88);
      addBox(bus, 0.43, 0.22, 0.085, headlampMat, x, 1.48, 3.93);
      addBox(bus, 0.22, 0.075, 0.09, mat(0xffb34b, 0.3), x, 1.19, 3.93);
      addBox(bus, 0.48, 0.38, 0.08, tailLampMat, x, 1.48, -3.88);
      addBox(bus, 0.58, 0.13, 0.08, chrome, x, 0.88, -3.91);
    }
    addBox(bus, 2.78, 0.22, 0.15, darkMat, 0, 0.90, -3.86);
    addBox(bus, 1.65, 0.12, 0.06, chrome, 0, 0.86, -3.95);

    // Driver cockpit, steering wheel, dashboard and passenger seating.
    const dashboardMat = mat(0x202a30, 0.48);
    addBox(bus, 2.55, 0.34, 0.72, dashboardMat, 0, 2.12, 2.58);
    addBox(bus, 0.88, 0.10, 0.30, blackGlass, 0, 2.36, 2.55);
    const steering = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 24), darkMat);
    steering.position.set(-0.78, 2.34, 2.05);
    steering.rotation.x = Math.PI / 2.8;
    bus.add(steering);
    addBox(bus, 0.70, 0.90, 0.68, darkMat, -0.78, 1.42, 1.82);
    const seatMat = mat(0x34444a, 0.8);
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const seatX = side * 0.72;
        const seatZ = 1.02 - row * 1.25;
        addBox(bus, 0.72, 0.22, 0.62, seatMat, seatX, 1.05, seatZ);
        addBox(bus, 0.72, 0.76, 0.16, seatMat, seatX, 1.43, seatZ - 0.22);
        const passenger = new THREE.Group();
        const skin = mat([0x9a684d, 0xb9825c, 0x704b3a][(row + (side > 0 ? 1 : 0)) % 3]);
        const shirt = mat([0x9a3934, 0x315d78, 0x6d7541][(row + (side > 0 ? 2 : 0)) % 3]);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.58, 8), shirt);
        torso.position.y = 1.85;
        passenger.add(torso);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skin);
        head.position.y = 2.26;
        passenger.add(head);
        passenger.position.set(seatX, 0, seatZ + 0.05);
        bus.add(passenger);
      }
    }
    bus.position.set(gameRef.current?.x ?? 0, 0, 5);
    bus.rotation.y = Math.PI;
    scene.add(bus);
    if (timeOfDay === "NIGHT") {
      for (const x of [-0.88, 0.88]) {
        const beam = new THREE.SpotLight(0xe9f4ff, 16, 52, Math.PI / 7, 0.62, 1.2);
        beam.position.set(x, 1.65, 3.8);
        const target = new THREE.Object3D();
        target.position.set(x, 0.3, 30);
        bus.add(beam); bus.add(target); beam.target = target;
      }
    }
    // Street lamps give the road a recognisable city-highway profile.
    const streetLights: THREE.Group[] = [];
    const poleMat = mat(0x4a5457, 0.62);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffc86a, emissiveIntensity: timeOfDay === "NIGHT" ? 2.4 : 0.18 });
    for (let i = 0; i < 9; i++) {
      for (const side of [-1, 1]) {
        const lightGroup = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 5.8, 7), poleMat);
        pole.position.y = 2.9; lightGroup.add(pole);
        addBox(lightGroup, 1.15, 0.09, 0.1, poleMat, -side * 0.5, 5.7, 0);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.34), lampMat);
        lamp.position.set(-side * 1.02, 5.62, 0); lightGroup.add(lamp);
        lightGroup.position.set(side * 8.15, 0, 14 - i * 43);
        scene.add(lightGroup); streetLights.push(lightGroup);
      }
    }

    // Mixed Bangladeshi road traffic: sedans, microbuses, trucks, CNGs and coaches.
    const trafficCars: THREE.Group[] = [];
    const trafficBrains: TrafficVehicle[] = [];
    const trafficWheelSets: THREE.Mesh[][] = [];
    const trafficTypes = ["sedan", "microbus", "truck", "cng", "coach"] as const;
    const trafficColors = [0xc84639, 0xe4e3dc, 0x315c91, 0xd8a43e, 0x39785a, 0x8c4c65];
    const trafficGlass = new THREE.MeshStandardMaterial({
      color: 0x173b4a, roughness: 0.24, metalness: 0.12, transparent: true, opacity: 0.68
    });
    const trafficTyreMat = mat(0x151a1d, 0.92);
    const trafficRimMat = mat(0x9da9ad, 0.34);
    const trafficChrome = mat(0xb9c3c5, 0.32);

    const createTrafficVehicle = (type: typeof trafficTypes[number], color: number) => {
      const vehicle = new THREE.Group();
      const wheels: THREE.Mesh[] = [];
      const paint = mat(color, 0.42);
      const dark = mat(0x172128, 0.7);
      const lamp = new THREE.MeshStandardMaterial({ color: 0xfff2cd, emissive: 0xffd78a, emissiveIntensity: timeOfDay === "NIGHT" ? 1.8 : 0.18 });
      const rearLamp = new THREE.MeshStandardMaterial({ color: 0xff3434, emissive: 0xa90000, emissiveIntensity: timeOfDay === "NIGHT" ? 1.1 : 0.12 });
      const addTrafficWheel = (x: number, z: number, radius = 0.34) => {
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.22, 12), trafficTyreMat);
        tyre.rotation.z = Math.PI / 2;
        tyre.position.set(x, radius, z);
        vehicle.add(tyre);
        wheels.push(tyre);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.235, 12), trafficRimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.copy(tyre.position);
        vehicle.add(rim);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, 0.245, 10), dark);
        cap.rotation.z = Math.PI / 2;
        cap.position.copy(tyre.position);
        vehicle.add(cap);
      };
      const addFrontRearLights = (width: number, frontZ: number, rearZ: number, y: number) => {
        for (const x of [-width * 0.37, width * 0.37]) {
          addBox(vehicle, 0.22, 0.13, 0.055, lamp, x, y, frontZ);
          addBox(vehicle, 0.22, 0.17, 0.055, rearLamp, x, y, rearZ);
        }
        addBox(vehicle, 0.72, 0.20, 0.055, dark, 0, y - 0.28, frontZ);
        addBox(vehicle, 0.72, 0.08, 0.055, trafficChrome, 0, y - 0.34, rearZ);
      };

      if (type === "sedan") {
        addBox(vehicle, 1.90, 0.62, 3.95, paint, 0, 0.67, 0);
        addBox(vehicle, 1.86, 0.25, 1.12, paint, 0, 0.98, -1.38);
        addBox(vehicle, 1.82, 0.23, 0.75, paint, 0, 0.96, 1.52);
        addBox(vehicle, 1.48, 0.70, 1.92, dark, 0, 1.31, 0.02);
        addBox(vehicle, 1.38, 0.56, 1.73, trafficGlass, 0, 1.37, 0.02);
        for (const side of [-1, 1]) {
          addBox(vehicle, 0.045, 0.48, 0.72, trafficGlass, side * 0.755, 1.39, -0.40);
          addBox(vehicle, 0.045, 0.48, 0.70, trafficGlass, side * 0.755, 1.39, 0.43);
          addBox(vehicle, 0.055, 0.55, 0.07, paint, side * 0.77, 1.36, 0.02);
          addTrafficWheel(side * 0.91, -1.18, 0.34);
          addTrafficWheel(side * 0.91, 1.20, 0.34);
          addBox(vehicle, 0.07, 0.13, 0.38, trafficChrome, side * 0.96, 1.13, -1.10);
        }
        addBox(vehicle, 1.38, 0.48, 0.055, trafficGlass, 0, 1.39, -0.96);
        addBox(vehicle, 1.28, 0.38, 0.055, trafficGlass, 0, 1.34, 1.01);
        addFrontRearLights(1.9, -2.00, 2.00, 0.83);
      } else if (type === "microbus" || type === "coach") {
        const isCoach = type === "coach";
        const length = isCoach ? 4.75 : 4.18;
        addBox(vehicle, 1.96, 0.72, length, dark, 0, 0.73, 0);
        addBox(vehicle, 1.91, isCoach ? 1.72 : 1.48, length - 0.14, paint, 0, isCoach ? 1.82 : 1.62, 0);
        for (const side of [-1, 1]) {
          const windowCount = isCoach ? 5 : 4;
          for (let w = 0; w < windowCount; w++) {
            const z = -length / 2 + 0.58 + w * ((length - 1.16) / (windowCount - 1));
            addBox(vehicle, 0.045, isCoach ? 0.68 : 0.58, isCoach ? 0.72 : 0.66, trafficGlass, side * 0.985, isCoach ? 2.12 : 1.96, z);
            addBox(vehicle, 0.06, isCoach ? 0.82 : 0.72, 0.055, paint, side * 1.0, isCoach ? 2.12 : 1.96, z - 0.38);
          }
          addTrafficWheel(side * 0.94, -length * 0.31, 0.39);
          addTrafficWheel(side * 0.94, length * 0.31, 0.39);
          addBox(vehicle, 0.06, 0.12, length - 0.25, trafficChrome, side * 1.0, 1.22, 0);
        }
        addBox(vehicle, 1.64, 0.78, 0.06, trafficGlass, 0, isCoach ? 2.11 : 1.91, -length / 2 - 0.015);
        addBox(vehicle, 1.55, 0.62, 0.06, trafficGlass, 0, isCoach ? 2.02 : 1.86, length / 2 + 0.015);
        addBox(vehicle, 2.0, 0.12, length + 0.05, trafficChrome, 0, isCoach ? 2.76 : 2.37, 0);
        addFrontRearLights(1.96, -length / 2 - 0.06, length / 2 + 0.06, 0.92);
      } else if (type === "truck") {
        // Cab-forward delivery truck with a separate tall cargo box.
        addBox(vehicle, 2.00, 0.70, 4.50, dark, 0, 0.68, 0);
        addBox(vehicle, 1.92, 1.54, 1.72, paint, 0, 1.42, -1.27);
        addBox(vehicle, 1.82, 0.72, 0.06, trafficGlass, 0, 1.78, -2.16);
        addBox(vehicle, 1.88, 1.72, 2.52, mat(0xc3c9ca, 0.82), 0, 1.50, 1.0);
        addBox(vehicle, 1.94, 0.10, 2.60, trafficChrome, 0, 2.40, 1.0);
        for (const side of [-1, 1]) {
          addBox(vehicle, 0.06, 0.08, 2.48, dark, side * 0.98, 0.96, 1.0);
          addTrafficWheel(side * 0.96, -1.32, 0.40);
          addTrafficWheel(side * 0.96, 1.42, 0.40);
          addBox(vehicle, 0.05, 0.46, 0.62, trafficGlass, side * 0.97, 1.75, -1.28);
          addBox(vehicle, 0.06, 0.12, 0.46, trafficChrome, side * 1.04, 1.05, -1.8);
        }
        addFrontRearLights(2.0, -2.17, 2.28, 1.02);
        addBox(vehicle, 0.12, 0.12, 0.58, dark, 0.92, 2.33, 1.52);
      } else {
        // Bangladesh-style CNG auto-rickshaw: compact cabin, canopy and three wheels.
        addBox(vehicle, 1.63, 0.42, 2.75, dark, 0, 0.52, 0);
        addBox(vehicle, 1.54, 0.90, 1.92, paint, 0, 1.12, 0.27);
        addBox(vehicle, 1.62, 0.15, 2.10, mat(0x183d37, 0.58), 0, 1.66, 0.24);
        addBox(vehicle, 1.28, 0.54, 0.055, trafficGlass, 0, 1.21, -0.72);
        addBox(vehicle, 1.22, 0.46, 0.055, trafficGlass, 0, 1.20, 1.25);
        for (const side of [-1, 1]) {
          addBox(vehicle, 0.045, 0.52, 0.70, trafficGlass, side * 0.78, 1.20, 0.28);
          addBox(vehicle, 0.065, 0.08, 1.02, trafficChrome, side * 0.81, 0.80, 0.28);
          addTrafficWheel(side * 0.78, 0.87, 0.31);
        }
        addTrafficWheel(0, -1.08, 0.29);
        addFrontRearLights(1.63, -1.13, 1.42, 0.82);
        addBox(vehicle, 0.65, 0.10, 0.045, trafficChrome, 0, 0.78, -1.17);
      }
      return { vehicle, wheels };
    };

    const trafficCount = traffic === "LOW" ? 3 : traffic === "MEDIUM" ? 7 : 12;
    for (let i = 0; i < trafficCount; i++) {
      const type = trafficTypes[i % trafficTypes.length];
      const { vehicle, wheels } = createTrafficVehicle(type, trafficColors[i % trafficColors.length]);
      vehicle.position.set(i % 2 === 0 ? -5.3 : 5.3, 0, -25 - i * 23);
      scene.add(vehicle);
      trafficCars.push(vehicle);
      trafficWheelSets.push(wheels);
      trafficBrains.push({ x: vehicle.position.x, z: vehicle.position.z, speed: 28 + (i % 4) * 5, lane: i % 2 === 0 ? -1 : 1, changing: 0 });
    }

    // Dynamic rain streaks use a single geometry to stay lightweight.
    const rainDrops = weather === "RAIN" ? 240 : 0;
    const rainGeometry = weather === "RAIN" ? new THREE.BufferGeometry() : null;
    const rainPositions = weather === "RAIN" ? new Float32Array(rainDrops * 6) : null;
    if (rainGeometry && rainPositions) {
      for (let i = 0; i < rainDrops; i++) {
        const offset = i * 6;
        const x = (Math.random() - 0.5) * 28, y = Math.random() * 24 + 1, z = -70 + Math.random() * 95;
        rainPositions.set([x, y, z, x - 0.12, y + 0.58, z], offset);
      }
      rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3).setUsage(THREE.DynamicDrawUsage));
      scene.add(new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: 0xc9e5f2, transparent: true, opacity: 0.5 })));
    }

    const previous = gameRef.current;
    const physics: VehicleState = { speedKmh: previous?.speed ?? 0, steering: previous?.steer ?? 0, lateralPosition: previous?.x ?? 0, engineRpm: 650, gear: 0, damage: 0 };
    const state = {
      speed: previous?.speed ?? 0,
      steer: previous?.steer ?? 0,
      distance: previous?.distance ?? 0,
      running: true,
      camera,
      x: previous?.x ?? 0
    };
    gameRef.current = state;
    physicsRef.current = physics;
    let collisionCooldown = 0;
    let last = performance.now();
    let frame = 0;
    let raf = 0;

    const onResize = () => {
      if (!host) return;
      camera3d.aspect = host.clientWidth / host.clientHeight;
      camera3d.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!pausedRef.current && state.running) {
        const forward = keys.current.ArrowUp || keys.current.w;
        const backward = keys.current.ArrowDown || keys.current.s;
        const left = keys.current.ArrowLeft || keys.current.a;
        const right = keys.current.ArrowRight || keys.current.d;
        const activeBus = GARAGE_BUSES.find((item) => item.id === progress.selectedBus) ?? GARAGE_BUSES[0];
        const result = stepBusPhysics(physics, { throttle: !!forward, brake: !!backward, steer: (right ? 1 : 0) - (left ? 1 : 0), maxSpeed: activeBus.topSpeed }, dt);
        Object.assign(physics, result);
        state.speed = physics.speedKmh;
        state.steer = physics.steering;
        state.x = physics.lateralPosition;
        bus.position.x = physics.lateralPosition;
        bus.rotation.z = -physics.steering * 0.055;
        steering.rotation.z = -physics.steering * 0.58;
        const travel = state.speed * dt * 0.19;
        // km/h × seconds ÷ 3,600 = kilometres travelled.
        state.distance += state.speed * dt / 3600;
        collisionCooldown = Math.max(0, collisionCooldown - dt);
        audioRef.current?.setEngine(state.speed, physics.engineRpm);
        wheelMeshes.forEach((wheel) => { wheel.rotation.x -= travel * 1.65; });
        buildings.forEach((group) => {
          group.position.z += travel;
          if (group.position.z > 30) group.position.z -= 365;
        });
        streetLights.forEach((light) => {
          light.position.z += travel;
          if (light.position.z > 26) light.position.z -= 390;
        });
        roadsideTrees.forEach((tree) => {
          tree.position.z += travel;
          if (tree.position.z > 24) tree.position.z -= 390;
        });
        roadDashes.forEach((dash) => {
          dash.position.z += travel;
          if (dash.position.z > 28) dash.position.z -= 360;
        });
        trafficCars.forEach((car, i) => {
          const brain = updateTraffic(trafficBrains[i], dt, state.speed);
          Object.assign(trafficBrains[i], brain);
          car.position.x = brain.x;
          car.position.z = brain.z;
          const relativeWheelTravel = Math.max(0.08, Math.abs(state.speed - brain.speed) * dt * 0.19);
          trafficWheelSets[i].forEach((wheel) => { wheel.rotation.x -= relativeWheelTravel * 2.0; });
          if (hasPlayerCollision(bus.position.x, brain) && collisionCooldown <= 0) {
            physics.speedKmh *= 0.48;
            physics.damage = Math.min(100, physics.damage + 8);
            state.speed = physics.speedKmh;
            collisionCooldown = 1.1;
            setNotice("COLLISION · DRIVE CAREFULLY");
          }
          if (car.position.z > 18) {
            car.position.z = -220 - (i * 17);
            car.position.x = i % 2 === 0 ? -5.3 : 5.3;
            trafficBrains[i].z = car.position.z;
            trafficBrains[i].x = car.position.x;
            trafficBrains[i].changing = 0;
          }
        });
      }
      if (rainPositions && rainGeometry) {
        for (let i = 0; i < rainDrops; i++) {
          const offset = i * 6;
          rainPositions[offset + 1] -= dt * 26;
          rainPositions[offset + 4] -= dt * 26;
          rainPositions[offset] -= dt * 1.5;
          rainPositions[offset + 3] -= dt * 1.5;
          if (rainPositions[offset + 1] < 0) {
            const x = (Math.random() - 0.5) * 28, y = 15 + Math.random() * 12, z = -70 + Math.random() * 95;
            rainPositions.set([x, y, z, x - 0.12, y + 0.58, z], offset);
          }
        }
        (rainGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
      if (!routeReachedRef.current && state.distance >= selectedRoute.distance) {
        routeReachedRef.current = true;
        setRouteReached(true);
        setPaused(true);
        setNotice("DESTINATION REACHED · CLAIM YOUR FARE");
      }
      if (pausedRef.current) audioRef.current?.setEngine(0, 650);
      if (cameraRef.current === "CHASE") {
        const desired = new THREE.Vector3(bus.position.x * 0.55, 5.1, 13.8);
        camera3d.position.lerp(desired, 0.08);
        camera3d.lookAt(bus.position.x * 0.35, 1.7, -7);
      } else {
        camera3d.position.set(bus.position.x - 0.45, 2.68, bus.position.z + 0.2);
        camera3d.lookAt(bus.position.x - 0.45, 2.4, bus.position.z - 24);
      }
      if (frame++ % 8 === 0) {
        setSpeed(Math.round(state.speed));
        setDistance(Number(state.distance.toFixed(2)));
        setRpm(Math.round(physics.engineRpm));
        setGear(physics.gear);
        setDamage(Math.round(physics.damage));
      }
      renderer.render(scene, camera3d);
    };

    window.addEventListener("resize", onResize);
    raf = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      physicsRef.current = null;
      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            material.dispose();
            if ((material instanceof THREE.MeshBasicMaterial || material instanceof THREE.MeshStandardMaterial) && material.map && !disposedTextures.has(material.map)) {
              material.map.dispose();
              disposedTextures.add(material.map);
            }
          });
        }
      });
      if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement);
    };
  }, [quality, traffic, weather, timeOfDay, progress.selectedBus, routeId]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=\"true\"]")) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
      keys.current[key] = true;
      if (!event.repeat && ["ArrowUp", "w", "ArrowDown", "s"].includes(key)) audioRef.current?.startEngine();
      if (!event.repeat && ["ArrowLeft", "ArrowRight", "a", "d"].includes(key)) { audioRef.current?.startEngine(); audioRef.current?.indicator(); }
      if (event.key === " " && !event.repeat) setPaused((value) => !value);
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      keys.current[key] = false;
    };
    const clearKeys = () => { keys.current = {}; };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSettingsOpen(false);
      setProfileOpen(false);
      setGarageOpen(false);
      if (realMapOpenRef.current) {
        setRealMapOpen(false);
        setPaused(pausedBeforeMapRef.current);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", clearKeys);
    };
  }, []);

  useEffect(() => {
    const best = Math.max(bestScore, Math.floor(distance * 10));
    if (best > bestScore) {
      setBestScore(best);
      writeBrowserSetting("dc-best", String(best));
    }
  }, [distance, bestScore]);

  const finishTrip = () => {
    if (!routeReachedRef.current) { setNotice("REACH YOUR DESTINATION BEFORE CLAIMING FARE"); return; }
    const reward = rewardForTrip(selectedRoute.fare * passengers, Math.max(distance, 1));
    const next = { ...progress, coins: progress.coins + reward.coins, xp: progress.xp + reward.xp, trips: progress.trips + 1 };
    setProgress(next);
    saveProgress(next);
    setPassengers(0);
    resetDrive();
    setNotice(`TRIP COMPLETE · +${reward.coins} COINS · +${reward.xp} XP`);
  };

  const buyBus = (busId: string) => {
    const bus = GARAGE_BUSES.find((item) => item.id === busId);
    if (!bus) return;
    if (progress.ownedBusIds.includes(busId)) {
      const next = { ...progress, selectedBus: busId };
      setProgress(next); saveProgress(next); setNotice(`${bus.name.toUpperCase()} SELECTED`); return;
    }
    if (progress.coins < bus.price) { setNotice("NOT ENOUGH COINS · COMPLETE MORE TRIPS"); return; }
    const next = { ...progress, coins: progress.coins - bus.price, selectedBus: busId, ownedBusIds: [...progress.ownedBusIds, busId] };
    setProgress(next); saveProgress(next); setNotice(`${bus.name.toUpperCase()} UNLOCKED`);
  };

  const setDriveKey = (key: string, pressed: boolean) => {
    keys.current[key] = pressed;
    if (pressed && ["w", "s"].includes(key)) audioRef.current?.startEngine();
    if (pressed && ["a", "d"].includes(key)) { audioRef.current?.startEngine(); audioRef.current?.indicator(); }
  };

  const honk = () => {
    try {
      audioRef.current?.startEngine();
      audioRef.current?.horn();
      setNotice("HORN · CLEAR THE ROAD");
    } catch {
      setNotice("HORN AUDIO IS NOT AVAILABLE IN THIS BROWSER");
    }
  };

  const saveDriver = () => {
    const clean = driverName.trim().slice(0, 22) || "Guest Driver";
    setDriverName(clean);
    writeBrowserSetting("dc-driver", clean);
    setProfileOpen(false);
    setNotice(`WELCOME BACK, ${clean.toUpperCase()}`);
  };

  return (
    <main className="game-shell">
      <div className="game-world" ref={hostRef} />
      <div className="world-vignette" />
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark">DC</span><span>ঢাকার চাকা<small> BANGLADESH BUS SIMULATOR</small></span></a>
        <div className="top-actions">
          <button className="quiet-button" onClick={() => { setSettingsOpen(false); setGarageOpen(false); setRealMapOpen(false); setProfileOpen(true); }}>♙ {driverName}</button>
          <button className="quiet-button" onClick={() => { setSettingsOpen(false); setProfileOpen(false); setRealMapOpen(false); setGarageOpen(true); }}>GARAGE · ৳{progress.coins}</button>
          <button className="quiet-button real-map-button" onClick={() => { setSettingsOpen(false); setGarageOpen(false); setProfileOpen(false); pausedBeforeMapRef.current = paused; setPaused(true); setRealMapOpen(true); setNotice("REAL MAP VIEW · GAME PAUSED"); }}>▦ REAL MAP</button>
          <PWAInstallControl />
          <button className="icon-button" aria-label="Settings" onClick={() => { setGarageOpen(false); setProfileOpen(false); setRealMapOpen(false); setSettingsOpen(true); }}>⚙</button>
        </div>
      </header>

      <section className="route-panel glass-panel">
        <div className="eyebrow">YOUR NEXT JOURNEY</div>
        <div className="route-title">{selectedRoute.from}<span> → </span>{selectedRoute.to}</div>
        <div className="route-meta"><span>📍 {selectedRoute.city}</span><span>◷ {selectedRoute.distance} KM</span><span>৳ {selectedRoute.fare}/ticket</span></div>
        <div className="route-progress"><div style={{ width: String(routeProgress) + "%" }} /></div>
        <div className="route-progress-label"><span>JOURNEY PROGRESS</span><b>{routeProgress}%</b></div>
        <select value={routeId} onChange={(event) => { setRouteId(event.target.value); routeReachedRef.current = false; setRouteReached(false); resetDrive(); setNotice("ROUTE UPDATED · READY TO DRIVE"); }}>
          {ROUTES.map((route) => <option key={route.id} value={route.id}>{route.city} · {route.from} → {route.to}</option>)}
        </select>
      </section>

      <section className="status-panel glass-panel">
        <div className="status-label">LIVE TELEMETRY <span className="live-dot" /></div>
        <div className="speed-row"><strong>{speed}</strong><span>KM/H</span></div>
        <div className="telemetry-line"><span>TRIP DISTANCE</span><b>{distance.toFixed(1)} / {selectedRoute.distance} km</b></div>
        <div className="telemetry-line"><span>BEST SCORE</span><b>{bestScore.toLocaleString()}</b></div>
        <div className="gear-row"><span className="gear-active">{gear === 0 ? "N" : `D${gear}`}</span><span>{rpm} RPM</span><span>ENGINE ON</span></div>
        <div className="telemetry-line"><span>BODY CONDITION</span><b>{Math.max(0, 100 - damage)}%</b></div>
        <div className="telemetry-line"><span>PASSENGERS</span><b>{passengers}/30</b></div>
        <div className="telemetry-line"><span>TRIPS · XP</span><b>{progress.trips} · {progress.xp}</b></div>
      </section>

      <div className="drive-notice">{paused ? "Ⅱ  PAUSED" : notice}</div>

      <section className="bottom-hud">
        <div className="control-hint glass-panel"><b>KEYBOARD</b><span>W / ↑ ACCELERATE</span><span>S / ↓ BRAKE</span><span>A / ← TURN LEFT</span><span>D / → TURN RIGHT</span><span>SPACE PAUSE</span></div>
        <div className="drive-actions">
          <button className="hud-button horn-button" onClick={honk}>♬ HORN</button>
          <button className="hud-button" onClick={() => { if (speed > 5) { setNotice("STOP THE BUS TO BOARD PASSENGERS"); return; } setPassengers((count) => Math.min(30, count + 5)); setNotice("5 PASSENGERS BOARDED · TICKETS READY"); }}>＋ BOARD</button>
          <button className="hud-button" disabled={!routeReached} onClick={finishTrip}>৳ CLAIM FARE</button>
          <button className="hud-button" onClick={() => { setCamera(camera === "CHASE" ? "COCKPIT" : "CHASE"); setNotice(camera === "CHASE" ? "COCKPIT CAMERA" : "CHASE CAMERA"); }}>◉ {camera === "CHASE" ? "CHASE CAM" : "COCKPIT"}</button>
          <button className="hud-button" onClick={() => setPaused((value) => !value)}>{paused ? "▶ RESUME" : "Ⅱ PAUSE"}</button>
          <button className="hud-button danger" onClick={resetDrive}>↻ RESET</button>
        </div>
      </section>

      {settingsOpen && <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}><section className="settings-modal glass-panel" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading"><div><div className="eyebrow">GAME CONFIGURATION</div><h2>Settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)}>×</button></div>
        <label>GRAPHICS QUALITY<select value={quality} onChange={(event) => setQuality(event.target.value as Quality)}>{(["LOW", "MEDIUM", "HIGH", "ULTRA"] as Quality[]).map((item) => <option key={item}>{item}</option>)}</select></label>
        <p className="setting-help">LOW is recommended for older laptops and integrated graphics.</p>
        <label>TRAFFIC DENSITY<select value={traffic} onChange={(event) => setTraffic(event.target.value as Traffic)}>{(["LOW", "MEDIUM", "HIGH"] as Traffic[]).map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>WEATHER<select value={weather} onChange={(event) => setWeather(event.target.value as Weather)}><option value="CLEAR">CLEAR</option><option value="RAIN">RAIN</option><option value="FOG">FOG</option></select></label>
        <label>TIME OF DAY<select value={timeOfDay} onChange={(event) => setTimeOfDay(event.target.value as TimeOfDay)}><option value="DAY">DAY</option><option value="SUNSET">SUNSET</option><option value="NIGHT">NIGHT</option></select></label>
        <label>CAMERA VIEW<select value={camera} onChange={(event) => setCamera(event.target.value as CameraMode)}><option value="CHASE">CHASE CAMERA</option><option value="COCKPIT">COCKPIT CAMERA</option></select></label>
        <button className="primary-button" onClick={() => setSettingsOpen(false)}>SAVE SETTINGS</button>
      </section></div>}

      {garageOpen && <div className="modal-backdrop" onClick={() => setGarageOpen(false)}><section className="settings-modal glass-panel" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading"><div><div className="eyebrow">FLEET MANAGEMENT</div><h2>Bus Garage</h2></div><button className="icon-button" onClick={() => setGarageOpen(false)}>×</button></div>
        <p className="setting-help">Wallet: ৳{progress.coins} · Completed trips: {progress.trips} · Experience: {progress.xp} XP</p>
        {GARAGE_BUSES.map((bus) => <div key={bus.id} style={{borderTop:"1px solid var(--line)",padding:"12px 0"}}><strong>{bus.name}</strong><p className="setting-help">{bus.description} · Top speed {bus.topSpeed} km/h · {bus.price === 0 ? "FREE" : `৳${bus.price}`}</p><button className="primary-button" style={{marginTop:0}} onClick={() => buyBus(bus.id)}>{progress.selectedBus === bus.id ? "SELECTED" : progress.ownedBusIds.includes(bus.id) ? "SELECT BUS" : "BUY BUS"}</button></div>)}
        <button className="primary-button" onClick={() => setGarageOpen(false)}>BACK TO DRIVING</button>
      </section></div>}

      {profileOpen && <div className="modal-backdrop" onClick={() => setProfileOpen(false)}><section className="settings-modal glass-panel" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading"><div><div className="eyebrow">DRIVER PROFILE</div><h2>Welcome, driver</h2></div><button className="icon-button" onClick={() => setProfileOpen(false)}>×</button></div>
        <label>DRIVER NAME<input value={driverName} maxLength={22} onChange={(event) => setDriverName(event.target.value)} /></label>
        <p className="setting-help">This prototype saves your name and best score on this device only. Online accounts and a shared leaderboard need a database/backend.</p>
        <button className="primary-button" onClick={saveDriver}>SAVE PROFILE</button>
      </section></div>}

      <div className="touch-controls" aria-label="Touch driving controls">
        <div className="touch-steering">
          <button aria-label="Steer left" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDriveKey("a", true); }} onPointerUp={() => setDriveKey("a", false)} onLostPointerCapture={() => setDriveKey("a", false)} onPointerCancel={() => setDriveKey("a", false)}>◀</button>
          <button aria-label="Steer right" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDriveKey("d", true); }} onPointerUp={() => setDriveKey("d", false)} onLostPointerCapture={() => setDriveKey("d", false)} onPointerCancel={() => setDriveKey("d", false)}>▶</button>
        </div>
        <button className="touch-horn" aria-label="Horn" onClick={honk}>HORN</button>
        <div className="touch-pedals">
          <button className="touch-brake" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDriveKey("s", true); }} onPointerUp={() => setDriveKey("s", false)} onLostPointerCapture={() => setDriveKey("s", false)} onPointerCancel={() => setDriveKey("s", false)}>BRAKE</button>
          <button className="touch-gas" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDriveKey("w", true); }} onPointerUp={() => setDriveKey("w", false)} onLostPointerCapture={() => setDriveKey("w", false)} onPointerCancel={() => setDriveKey("w", false)}>GAS</button>
        </div>
      </div>
      <div className="city-tag"><span className="live-dot" /> {selectedRoute.city.toUpperCase()} · {selectedRoute.road.toUpperCase()} · {weather} · {timeOfDay} · {selectedBus.name.toUpperCase()}</div>
      <div className="build-tag">EARLY ACCESS · 3D PROTOTYPE</div>
      {realMapOpen && <RealMapView key={selectedRoute.id} route={selectedRoute} geography={ROUTE_GEOGRAPHY[selectedRoute.id]} onClose={() => { setRealMapOpen(false); setPaused(pausedBeforeMapRef.current); setNotice("MAP CLOSED · CONTINUE YOUR JOURNEY"); }} />}
    </main>
  );
}