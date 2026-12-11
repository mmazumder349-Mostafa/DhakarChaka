"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ROUTES } from "@/lib/routes";
import { stepBusPhysics, type VehicleState } from "@/lib/vehicle-physics";
import { updateTraffic, hasPlayerCollision, type TrafficVehicle } from "@/lib/traffic-ai";
import { environmentPalette, type Weather, type TimeOfDay } from "@/lib/environment";
import { GARAGE_BUSES, loadProgress, saveProgress, rewardForTrip, type DriverProgress } from "@/lib/progression";
import { BusAudio } from "@/lib/audio";

type Quality = "LOW" | "MEDIUM" | "HIGH" | "ULTRA";
type Traffic = "LOW" | "MEDIUM" | "HIGH";
type CameraMode = "CHASE" | "COCKPIT";

const qualityScale: Record<Quality, number> = { LOW: 0.65, MEDIUM: 0.85, HIGH: 1, ULTRA: 1.35 };

export default function BusSimulator() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<{ speed: number; steer: number; distance: number; running: boolean; camera: CameraMode; x: number } | null>(null);
  const [quality, setQuality] = useState<Quality>("MEDIUM");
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
  const [progress, setProgress] = useState<DriverProgress>({ coins: 0, trips: 0, xp: 0, selectedBus: "classic", ownedBusIds: ["classic"] });
  const [passengers, setPassengers] = useState(8);
  const [routeReached, setRouteReached] = useState(false);
  const audioRef = useRef<BusAudio | null>(null);
  const physicsRef = useRef<VehicleState | null>(null);
  const routeReachedRef = useRef(false);
  const [driverName, setDriverName] = useState("Guest Driver");
  const [bestScore, setBestScore] = useState(0);
  const [notice, setNotice] = useState("ENGINE READY · START YOUR JOURNEY");
  const keys = useRef<Record<string, boolean>>({});
  const pausedRef = useRef(paused);
  const cameraRef = useRef(camera);
  pausedRef.current = paused;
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
    const savedName = localStorage.getItem("dc-driver");
    const savedBest = Number(localStorage.getItem("dc-best") || 0);
    const savedQuality = localStorage.getItem("dc-quality");
    const savedTraffic = localStorage.getItem("dc-traffic");
    const savedCamera = localStorage.getItem("dc-camera");
    if (savedName) setDriverName(savedName);
    if (Number.isFinite(savedBest)) setBestScore(savedBest);
    if (savedQuality === "LOW" || savedQuality === "MEDIUM" || savedQuality === "HIGH" || savedQuality === "ULTRA") setQuality(savedQuality);
    if (savedTraffic === "LOW" || savedTraffic === "MEDIUM" || savedTraffic === "HIGH") setTraffic(savedTraffic);
    if (savedCamera === "CHASE" || savedCamera === "COCKPIT") setCamera(savedCamera);
  }, []);

  useEffect(() => {
    localStorage.setItem("dc-quality", quality);
    localStorage.setItem("dc-traffic", traffic);
    localStorage.setItem("dc-camera", camera);
  }, [quality, traffic, camera]);

  const resetDrive = useCallback(() => {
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

    const renderer = new THREE.WebGLRenderer({ antialias: quality !== "LOW", powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * qualityScale[quality]);
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = quality === "HIGH" || quality === "ULTRA";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xd9efff, 0x65734e, palette.ambient));
    const sun = new THREE.DirectionalLight(timeOfDay === "NIGHT" ? 0x91aee8 : 0xfff0d6, palette.sun);
    sun.position.set(-35, 55, 25);
    sun.castShadow = renderer.shadowMap.enabled;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const mat = (color: number, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
    const asphalt = new THREE.MeshStandardMaterial({ color: palette.road, roughness: palette.roadRoughness, metalness: palette.roadMetalness });
    const concrete = mat(0x969b96);
    const grass = mat(0x718b58);
    const white = mat(0xf2eee0);
    const yellow = mat(0xf4c542);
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
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 6), yellow);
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
    for (let i = 0; i < 42; i++) {
      const group = new THREE.Group();
      const z = 18 - i * 8.7;
      for (const side of [-1, 1]) {
        const height = 5 + ((i * 7 + (side === 1 ? 3 : 0)) % 11);
        const width = 4.2 + (i % 3) * 1.2;
        const building = addBox(group, width, height, 5.5, mat(buildingColors[(i + (side === 1 ? 2 : 0)) % buildingColors.length]), side * (13.3 + (i % 2) * 2), height / 2, z + (side * (i % 4)));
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

    // Player bus: detailed low-poly body, windows, lights and wheels.
    const bus = new THREE.Group();
    const bodyMat = mat(0x0b6790, 0.55);
    const roofMat = mat(0xe7e8e5, 0.55);
    const glass = mat(0x183b4c, 0.25);
    addBox(bus, 3.05, 1.55, 7.2, bodyMat, 0, 1.65, 0);
    addBox(bus, 2.88, 1.25, 4.7, roofMat, 0, 3.02, -0.15);
    addBox(bus, 2.9, 0.18, 7.1, mat(0xf0c43d), 0, 2.45, 0);
    addBox(bus, 2.68, 0.92, 0.08, glass, 0, 3.05, 2.25);
    addBox(bus, 2.68, 0.82, 0.08, glass, 0, 3.02, -2.45);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) addBox(bus, 0.06, 0.76, 0.82, glass, side * 1.54, 3.02, -1.65 + i * 0.92);
      for (const z of [-2.2, 2.2]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.34, 12), mat(0x171a1c));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * 1.58, 0.62, z);
        bus.add(wheel);
      }
      addBox(bus, 0.08, 0.18, 0.55, mat(0xffe6a2), side * 1.55, 1.55, 3.62);
    }
    // Simple cockpit details: dashboard, steering wheel, driver and passenger seats.
    const dashboardMat = mat(0x202a30, 0.5);
    addBox(bus, 2.65, 0.38, 0.78, dashboardMat, 0, 2.25, -1.45);
    addBox(bus, 0.9, 0.12, 0.35, mat(0x11191e), 0, 2.5, -1.35);
    const steering = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 18), mat(0x14191d));
    steering.position.set(-0.72, 2.35, -0.72);
    steering.rotation.x = Math.PI / 2.8;
    bus.add(steering);
    addBox(bus, 0.72, 0.95, 0.72, mat(0x343b3d), -0.72, 1.55, -0.15);
    const seatMat = mat(0x343f43);
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const seatX = side * 0.72;
        const seatZ = 1.35 - row * 1.2;
        addBox(bus, 0.72, 0.78, 0.62, seatMat, seatX, 1.05, seatZ);
        addBox(bus, 0.72, 0.82, 0.16, seatMat, seatX, 1.48, seatZ - 0.22);
        // Low-poly passenger silhouettes visible through the side windows.
        const passenger = new THREE.Group();
        const skin = mat([0x9a684d, 0xb9825c, 0x704b3a][(row + (side > 0 ? 1 : 0)) % 3]);
        const shirt = mat([0x9a3934, 0x315d78, 0x6d7541][(row + (side > 0 ? 2 : 0)) % 3]);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), skin);
        head.position.y = 1.85;
        passenger.add(head);
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.55, 7), shirt);
        torso.position.y = 1.43;
        passenger.add(torso);
        passenger.position.set(seatX, 0, seatZ + 0.05);
        bus.add(passenger);
      }
    }
    bus.position.set(gameRef.current?.x ?? 0, 0, 5);
    scene.add(bus);

    // Ambient traffic uses a small pool of reusable vehicles.
    const trafficCars: THREE.Group[] = [];
    const trafficBrains: TrafficVehicle[] = [];
    const trafficCount = traffic === "LOW" ? 3 : traffic === "MEDIUM" ? 7 : 12;
    for (let i = 0; i < trafficCount; i++) {
      const car = new THREE.Group();
      const color = [0xb74335, 0xd7d5cc, 0x315c91, 0xdaa83f][i % 4];
      addBox(car, 1.8, 0.85, 3.5, mat(color, 0.55), 0, 0.75, 0);
      addBox(car, 1.48, 0.65, 1.55, glass, 0, 1.42, -0.1);
      car.position.set(i % 2 === 0 ? -5.3 : 5.3, 0, -25 - i * 23);
      scene.add(car);
      trafficCars.push(car);
      trafficBrains.push({ x: car.position.x, z: car.position.z, speed: 28 + (i % 4) * 5, lane: i % 2 === 0 ? -1 : 1, changing: 0 });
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
        const result = stepBusPhysics(physics, { throttle: !!forward, brake: !!backward, steer: (left ? 1 : 0) - (right ? 1 : 0), maxSpeed: activeBus.topSpeed }, dt);
        Object.assign(physics, result);
        state.speed = physics.speedKmh;
        state.steer = physics.steering;
        state.x = physics.lateralPosition;
        bus.position.x = physics.lateralPosition;
        bus.rotation.z = -physics.steering * 0.055;
        const travel = state.speed * dt * 0.19;
        state.distance += travel;
        buildings.forEach((group) => {
          group.position.z += travel;
          if (group.position.z > 30) group.position.z -= 365;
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
          if (hasPlayerCollision(bus.position.x, brain)) {
            physics.speedKmh *= 0.48;
            physics.damage = Math.min(100, physics.damage + 8);
            state.speed = physics.speedKmh;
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
      if (cameraRef.current === "CHASE") {
        const desired = new THREE.Vector3(bus.position.x * 0.55, 5.1, 13.8);
        camera3d.position.lerp(desired, 0.08);
        camera3d.lookAt(bus.position.x * 0.35, 1.7, -7);
      } else {
        camera3d.position.set(bus.position.x - 0.45, 2.68, 3.15);
        camera3d.lookAt(bus.position.x - 0.45, 2.45, -24);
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
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement);
    };
  }, [quality, traffic, weather, timeOfDay, progress.selectedBus]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
      keys.current[key] = true;
      if (event.key === " " && !event.repeat) setPaused((value) => !value);
    };
    const up = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      keys.current[key] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => {
    const best = Math.max(bestScore, Math.floor(distance * 10));
    if (best > bestScore) {
      setBestScore(best);
      localStorage.setItem("dc-best", String(best));
    }
  }, [distance, bestScore]);

  const finishTrip = () => {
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
  };

  const honk = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sawtooth";
      oscillator.frequency.setValueAtTime(390, context.currentTime);
      oscillator.frequency.setValueAtTime(330, context.currentTime + 0.22);
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.13, context.currentTime + 0.025);
      gain.gain.setValueAtTime(0.13, context.currentTime + 0.38);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.48);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.5);
      oscillator.onended = () => void context.close();
    } catch {
      setNotice("HORN AUDIO IS NOT AVAILABLE IN THIS BROWSER");
    }
  };

  const saveDriver = () => {
    const clean = driverName.trim().slice(0, 22) || "Guest Driver";
    setDriverName(clean);
    localStorage.setItem("dc-driver", clean);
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
          <button className="quiet-button" onClick={() => setProfileOpen(true)}>♙ {driverName}</button>
          <button className="quiet-button" onClick={() => setGarageOpen(true)}>GARAGE · ৳{progress.coins}</button>
          <button className="icon-button" aria-label="Settings" onClick={() => setSettingsOpen(true)}>⚙</button>
        </div>
      </header>

      <section className="route-panel glass-panel">
        <div className="eyebrow">YOUR NEXT JOURNEY</div>
        <div className="route-title">{selectedRoute.from}<span> → </span>{selectedRoute.to}</div>
        <div className="route-meta"><span>📍 {selectedRoute.city}</span><span>◷ {selectedRoute.distance} KM</span><span>৳ {selectedRoute.fare}</span></div>
        <select value={routeId} onChange={(event) => { setRouteId(event.target.value); setNotice("ROUTE UPDATED · READY TO DRIVE"); }}>
          {ROUTES.map((route) => <option key={route.id} value={route.id}>{route.city} · {route.from} → {route.to}</option>)}
        </select>
      </section>

      <section className="status-panel glass-panel">
        <div className="status-label">LIVE TELEMETRY <span className="live-dot" /></div>
        <div className="speed-row"><strong>{speed}</strong><span>KM/H</span></div>
        <div className="telemetry-line"><span>TRIP DISTANCE</span><b>{distance.toFixed(1)} km</b></div>
        <div className="telemetry-line"><span>BEST SCORE</span><b>{bestScore.toLocaleString()}</b></div>
        <div className="gear-row"><span className="gear-active">{gear === 0 ? "N" : `D${gear}`}</span><span>{rpm} RPM</span><span>ENGINE ON</span></div>
        <div className="telemetry-line"><span>BODY CONDITION</span><b>{Math.max(0, 100 - damage)}%</b></div>
      </section>

      <div className="drive-notice">{paused ? "Ⅱ  PAUSED" : notice}</div>

      <section className="bottom-hud">
        <div className="control-hint glass-panel"><b>KEYBOARD</b><span>W / ↑ ACCELERATE</span><span>S / ↓ BRAKE</span><span>A D / ← → STEER</span><span>SPACE PAUSE</span></div>
        <div className="drive-actions">
          <button className="hud-button horn-button" onClick={honk}>♬ HORN</button>
          <button className="hud-button" onClick={() => { setPassengers((count) => Math.min(30, count + 5)); setNotice("PASSENGERS BOARDED · CHECK YOUR MIRRORS"); }}>＋ PASSENGERS</button>
          <button className="hud-button" onClick={finishTrip}>FINISH TRIP</button>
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
          <button aria-label="Steer left" onPointerDown={() => setDriveKey("a", true)} onPointerUp={() => setDriveKey("a", false)} onPointerLeave={() => setDriveKey("a", false)} onPointerCancel={() => setDriveKey("a", false)}>◀</button>
          <button aria-label="Steer right" onPointerDown={() => setDriveKey("d", true)} onPointerUp={() => setDriveKey("d", false)} onPointerLeave={() => setDriveKey("d", false)} onPointerCancel={() => setDriveKey("d", false)}>▶</button>
        </div>
        <div className="touch-pedals">
          <button className="touch-brake" onPointerDown={() => setDriveKey("s", true)} onPointerUp={() => setDriveKey("s", false)} onPointerLeave={() => setDriveKey("s", false)} onPointerCancel={() => setDriveKey("s", false)}>BRAKE</button>
          <button className="touch-gas" onPointerDown={() => setDriveKey("w", true)} onPointerUp={() => setDriveKey("w", false)} onPointerLeave={() => setDriveKey("w", false)} onPointerCancel={() => setDriveKey("w", false)}>GAS</button>
        </div>
      </div>
      <div className="city-tag"><span className="live-dot" /> {selectedRoute.city.toUpperCase()} · {selectedRoute.road.toUpperCase()} · {weather} · {timeOfDay}</div>
      <div className="build-tag">EARLY ACCESS · 3D PROTOTYPE</div>
    </main>
  );
}