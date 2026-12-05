# Leaflet 1.9.4

Vendored from the version-pinned CDN linked by [Leaflet's official installation guide](https://leafletjs.com/install.html#leaflet-19). The build embeds this local JavaScript and CSS in the site and OneDrive export; visitors do not depend on a JavaScript CDN.

- `leaflet.js`: https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js
  - Official SHA256 SRI: `20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=`
- `leaflet.css`: https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css
  - Official SHA256 SRI: `p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=`
- `LICENSE`: https://raw.githubusercontent.com/Leaflet/Leaflet/v1.9.4/LICENSE

Downloaded and checked against the published SRI hashes on 2026-12-05. Source-map references are removed only from the embedded build. This site uses custom text markers and custom layer controls, so Leaflet's optional marker and layer-button PNG assets are not needed.

Live map tiles are loaded from Japan's Geospatial Information Authority (GSI). Attribution is visible on the map and expanded credits are below it. Tiles are not bundled or bulk downloaded.
