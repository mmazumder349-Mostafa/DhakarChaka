# Dhakar Chaka

A Next.js + Three.js browser-based 3D bus simulator prototype set in Bangladesh.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy

Import this repository into Vercel. The framework preset is Next.js; use the default build command (`npm run build`) and output settings.

## Current prototype

- Procedural 3D road, sidewalks, buildings, trees and traffic.
- Low-poly player bus with chase and cockpit camera views.
- Keyboard driving: W / Arrow Up to accelerate, S / Arrow Down to brake, A/D or arrow keys to steer, Space to pause. Touch devices have on-screen steering and pedal controls.
- Graphics quality and traffic density controls, saved on the current device.
- Touchscreen steering, accelerator and brake controls, plus a simple horn tone.
- Driver camera and settings persist in the current browser.
- 20 Bangladesh city routes across Dhaka, Chattogram, Rajshahi, Rangpur, Khulna, Sylhet, Barishal, Cumilla and Mymensingh.
- Local driver name and best-score storage in the current browser.

## Important limitations

This is the first playable prototype, not a finished commercial simulator. The route selector currently changes route information; it does not yet generate geographically accurate city roads. The 3D environment uses procedural placeholder geometry, not photogrammetry or licensed bus/city assets. Driver profile and best score are local to one browser; there is no online authentication, cloud leaderboard, multiplayer, or database yet.

The next development stages should add route-specific road layouts and landmarks, a proper bus physics model, sound, mobile touch controls, and a real backend for accounts and global leaderboards.