# Dhakar Chaka

A Next.js + Three.js browser-based Bangladesh bus simulator prototype.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Current systems

- Procedural Three.js road, sidewalks, buildings, roadside trees and pooled traffic.
- Low-poly bus with chase/cockpit camera, keyboard and touch controls.
- Lightweight bus acceleration, braking, speed-sensitive steering, gear/RPM and off-road damage model (`lib/vehicle-physics.ts`).
- Traffic lane-change behaviour and collision response (`lib/traffic-ai.ts`).
- Graphics presets LOW/MEDIUM/HIGH/ULTRA and traffic density LOW/MEDIUM/HIGH.
- Day/sunset/night lighting plus clear/rain/fog environment presets.
- Bangladesh route list across Dhaka, Chattogram, Rajshahi, Rangpur, Khulna, Sylhet, Barishal, Cumilla and Mymensingh.
- Local driver name and best-score storage in the browser.

## Online leaderboard backend setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Copy `.env.example` to `.env.local` and fill in your project URL and keys.
4. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Vercel Environment Variables (server-only; never use a NEXT_PUBLIC prefix for the service role key).
5. Redeploy. The leaderboard API is available at `/api/leaderboard`.

The API is scaffolding until the Supabase project and environment variables are configured. The current UI does not yet provide a complete authenticated online profile or display a live global leaderboard.

## Honest limitations

This is an early browser prototype, not a finished simulator. City routes still share a procedural placeholder road rather than geographically accurate individual maps/landmarks. The physics and traffic logic are lightweight arcade models, not a full vehicle dynamics or robust traffic simulation. Weather presets currently change atmosphere/lighting; they do not yet implement full rain particles, wet-road reflections or fog-volume effects. The bus interior/passenger system, animated indicators, full engine audio, garage progression and account UI remain incomplete. No real browser playtest or successful production build is claimed until CI confirms it.
