# Margus Island Tycoon

A single-player, original 3D tropical resort-building prototype for Jarrett, Quinn and Brad. Each player starts with a separate $1,000,000 fictional budget.

## Play

1. Choose Jarrett, Quinn or Brad.
2. Choose one of the six building cards.
3. Select a highlighted plot on the island, or use the large previous/next plot buttons.
4. Confirm the cost with **Build**.
5. Use **Next day** to collect the daily income from your buildings.

Use the large view buttons to rotate and zoom; dragging the island is optional. The Properties button reveals optional information markers on completed buildings. Captain Leo reads the main instructions aloud using the browser's text-to-speech system. Sound can be muted or replayed.

Progress automatically saves separately for each profile using local storage **on that browser/device**. The profiles are not authenticated accounts and do not synchronize across devices. This prototype has no countdowns, server, multiplayer or paid items. The fictional economy uses fixed daily revenue and visitor capacity; more detailed economics and events are planned for later versions.

## Run locally

Use Node.js 22.16 or later.

```sh
npm ci
npm run dev
```

Production build: `npm run build`, then serve the `dist/` directory over HTTP. A recent browser supporting WebGL 2 is required. Speech synthesis voices vary by browser and operating system.

## Deploy to Render

Create a **Static Site** connected to this repository's `main` branch. Use:

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Node version: `22.16.0` or later

Alternatively use the included `render.yaml` with a Render Blueprint. A backend or paid web service is not needed.

## Art and technology

Original procedurally constructed Three.js terrain, water, vegetation, architectural models, boats and UI. Captain Leo's original portrait is a generated image. No external game models, artwork or runtime CDN assets. Three.js is installed and bundled by Vite.
