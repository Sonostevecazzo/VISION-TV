# VISION TV — Privacy Edition

Mobile-first IPTV web player for playlists and streams the user is authorized to access.

## Prototype features
- M3U/M3U Plus parser (EXTINF, group-title, tvg-logo, tvg-id)
- Direct HTTPS playlist import or local M3U file import
- Search, category filters, favorites and recent channels
- Progressive rendering in batches to avoid mounting huge playlists at once
- HLS playback through hls.js where browser and provider permit it
- Local browser storage only

## Privacy and playback limits
- No accounts, ads, analytics, telemetry, proprietary backend or stream proxy.
- Playlist requests go directly from browser to provider. CORS errors are reported; no proxy workaround.
- HTTPS pages cannot play insecure HTTP streams as active mixed content. Ask the provider for HTTPS stream URLs.
- MPEG-TS, codecs, CORS and provider authentication may limit browser playback.
- Browser storage is not Android Keystore encryption. Avoid shared browser profiles.
- NordVPN is configured separately at OS level.
- No DRM, geographic restriction, paywall or provider-access-control bypass.

## Run locally
npm install
npm run dev
npm run build

## Status
Early prototype. Build and device playback tests remain necessary. PWA installation, XMLTV EPG, Xtream API login, durable channel database, virtualized list and TV remote support are not implemented yet.
