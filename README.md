# Dhakar Chaka

A Next.js + Three.js browser-based Bangladesh bus driving game. It is designed to deploy directly from this GitHub repository to Vercel.

## Deploy on Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import `mmazumder349-Mostafa/DhakarChaka` from GitHub.
3. Keep the detected Next.js framework and default build settings.
4. Select **Deploy**. No database or environment variables are required for the local game systems. Vercel HTTPS satisfies the secure-context requirement for PWA installation and service workers.
5. After a successful deploy, open the Vercel URL. Future pushes to `main` will trigger new deployments when the Git integration is enabled.

## Progressive Web App (PWA)

The app includes a web manifest, navy-blue install icons, an install/help control, a same-origin service worker and a small offline fallback page. On Android/desktop Chrome, use **INSTALL APP** in the game header or the browser install command. On iPhone/iPad, use Safari **Share → Add to Home Screen**. Open the game once while online before trying the offline fallback. The offline mode keeps only the same-origin app shell and static assets; OpenStreetMap vector tiles and OSRM routing are intentionally not cached, so maps and road traces need a connection.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Implemented game systems

- Three.js 3D coach scene with procedural road traffic, roadside scenery, street lamps and cockpit.
- Real Map view using OpenStreetMap Foundation Shortbread vector tiles: mapped street network, waterways, parks/land use, place labels and building footprints, with optional low-poly 3D extrusion.
- Optional **TRACE ROAD** route geometry from the OSRM public demo server, fetched only on demand and cached in the current browser session.
- Geographic start/end anchors for all 23 listed routes in `lib/route-geography.ts`.
- Rebuilt low-poly coach with open cabin windows, visible passenger seats, route board, headlights, grille, wheel hubs and cockpit.
- Chase and cockpit cameras.
- Keyboard and touch steering, pointer-captured accelerator/brake pedals, dedicated touch horn, pause and reset controls.
- PWA install flow, mobile app icons, service worker app-shell caching and a clear offline fallback screen.
- Arcade vehicle physics with speed-sensitive steering, gears, RPM, off-road damage and collision cooldown.
- Day, sunset and night lighting; clear, rain streak and fog settings; wet-road material response.
- City-specific building palettes and selectable routes across Dhaka, Chattogram, Feni, Rajshahi, Rangpur, Khulna, Sylhet, Barishal, Cumilla and Mymensingh.
- Journey distance/progress, passenger boarding, destination arrival and fare rewards.
- Local garage with bus ownership, selection, top-speed differences, coins, XP and trip history.
- Local driver profile and best-score persistence in the browser.
- LOW/MEDIUM/HIGH/ULTRA graphics presets to help older computers.

## Online leaderboard backend

The repository includes an API foundation for a Supabase leaderboard. It is optional and does not block Vercel deployment. To activate it, create a Supabase project, run `supabase/schema.sql`, and add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Vercel Environment Variables. Never expose the service role key with a `NEXT_PUBLIC_` prefix.

## Geographic map data and accuracy

The in-game **REAL MAP** panel uses MapLibre GL JS with the OpenStreetMap Foundation Shortbread vector tiles and a published Shortbread style. It displays mapped road lines, mapped buildings, water and named places for each route's researched geographic anchors. The map is a real map view, not a Google Maps screenshot or copied Google map data. The driving world is still a separate procedural Three.js road scene; the map view has not yet been converted into a fully drivable, geographically continuous 3D city world.

OpenStreetMap coverage and building tags vary by neighbourhood. Shortbread provides building footprints but its building layer does not expose dependable per-building height attributes, so the optional 3D map extrusions use a modest illustrative height. See `OPEN_MAP_DATA.md` for attribution, caching and source notes.

## Current limitations

This is an evolving browser game, not a full commercial simulator. Roads and neighbourhoods are procedural representations, not surveyed 1:1 city maps. Vehicle handling is lightweight arcade physics; the bus cabin uses low-poly passenger models. Rain uses simple streak particles and the sound is synthesised with the browser Web Audio API. The driver profile, garage and progression are saved on the current browser/device; online accounts, cloud saves and a public multiplayer leaderboard are not yet connected. Test the deployed build on both desktop and mobile before sharing it widely.
