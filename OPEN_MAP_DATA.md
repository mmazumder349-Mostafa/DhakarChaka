# Open map data and attribution

Dhakar Chaka's **REAL MAP** view uses MapLibre GL JS to display the OpenStreetMap Foundation's Shortbread vector tiles and its published `colorful` MapLibre style.

## Required attribution

The map shows the OpenStreetMap attribution control. Keep it visible. The data is © OpenStreetMap contributors and is available under the Open Database License (ODbL).

- [OpenStreetMap copyright and licence](https://www.openstreetmap.org/copyright)
- [Open Database License](https://opendatacommons.org/licenses/odbl/)
- [OpenStreetMap vector tile usage policy](https://operations.osmfoundation.org/policies/vector/)
- [Shortbread tile schema](https://shortbread-tiles.org/schema/1.0/)

The app must not bulk-download or prefetch tiles. The browser map requests tiles interactively and relies on normal HTTP caching; do not set no-cache headers or add a background tile crawler.

## Data sources

- Vector road, water, land-use, place-name and building-footprint layers: OpenStreetMap Shortbread vector tiles.
- Map style: the published Shortbread `colorful` style hosted by the OpenStreetMap Foundation.
- Route endpoint anchors: `lib/route-geography.ts`, compiled from public place-coordinate references (OpenStreetMap-derived place listings and selected official road/transport references where noted in the source field).
- Map renderer: MapLibre GL JS (BSD-3-Clause).

## Accuracy notes

OpenStreetMap is community maintained. Its completeness and positional accuracy vary by neighbourhood, and names or building footprints can be missing or outdated. The route anchors locate the named start and destination areas; they do not by themselves define a verified road-by-road driving route.

Shortbread's building layer contains building footprints from zoom 14 onward, but it does not supply reliable per-building height values. Dhakar Chaka therefore gives mapped building footprints a simple low-poly display height in the 3D map view. This is a visual aid, not a claim about each real building's height.

The separate playable Three.js driving scene remains procedural at this stage. The REAL MAP view is the geographically grounded map layer; the roads have not yet been converted into a fully drivable, GPS-aligned 3D road network.

## Use and caching

Use the vector tiles only through interactive map display. Follow the current OSMF Vector Tile Usage Policy, keep attribution visible, allow standard browser caching according to the server's expiry headers (at least seven days as required by the policy), and do not scrape or bulk-download map tiles. Service availability is best-effort and is not guaranteed.

## Road route tracing

The **TRACE ROAD** button asks the public OSRM demo server for a route between the start and destination anchors. The returned road-following line and distance are cached in the current browser session so the same route is not requested repeatedly.

The public demo server is intended for reasonable **non-commercial** use, limited to no more than one request per second, and has no service-level or uptime guarantee. It is a convenience for this prototype, not a production routing contract. A commercial or high-traffic release should use a self-hosted OSRM deployment or a routing provider whose plan and terms match the app's use.
