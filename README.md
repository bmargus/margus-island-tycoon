# Margus Island Tycoon

A single-player, original 3D tropical resort-building prototype for Jarrett, Quinn and Brad. Each player starts with a separate $1,000,000 fictional budget.

## Play

1. Choose Jarrett, Quinn or Brad.
2. Choose one of the six building cards.
3. Select a highlighted plot on the island, or use the large previous/next plot buttons.
4. Confirm the cost with **Build**.
5. Use **Next day** to collect the current day’s forecast profit (revenue minus operating costs).
6. Respond to island events when they appear; Captain Leo reads the choices aloud.
7. Open **Island report** to see visitor demand, transport capacity, property utilization, profit, net worth and progress toward your next milestone.

Use the large view buttons to rotate and zoom; dragging the island is optional. The Properties button reveals optional information markers on completed buildings. Captain Leo reads the main instructions aloud using the browser's text-to-speech system. Sound can be muted or replayed.

Progress automatically saves separately for each profile using local storage **on that browser/device**. The profiles are not authenticated accounts and do not synchronize across devices. This prototype has no countdowns, server, multiplayer or paid items. The economy now calculates real in-game visitor demand from season, property mix and active event effects, limits arrivals by ferry/airport/marina transport and overnight capacity, and calculates property revenue from utilization minus operating expenses. Your first event arrives after two game days with a building, then new events occur every 3–5 days. Events pause the game until resolved; the pending choice, effects and news are saved. Property sales (70% of construction cost) provide a way to change strategy. Net worth equals cash plus original construction values, a simplified book-value measure. Existing v1 saves keep their original balances and properties. All money is fictional.

## Run locally

Use Node.js 22.16 or later.

```sh
npm ci
npm run dev
```

Economy tests: `node --test tests/economy.test.js`.

Production build: `npm run build`, then serve the `dist/` directory over HTTP. A recent browser supporting WebGL 2 is required. Speech synthesis voices vary by browser and operating system.

## Deploy to Render

Create a **Static Site** connected to this repository's `main` branch. Use:

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Node version: `22.16.0` or later

Alternatively use the included `render.yaml` with a Render Blueprint. A backend or paid web service is not needed.

## Art and technology

Original procedurally constructed Three.js terrain, water, vegetation, architectural models, boats and UI. Captain Leo's original portrait is a generated image. No external game models, artwork or runtime CDN assets. Three.js is installed and bundled by Vite.
