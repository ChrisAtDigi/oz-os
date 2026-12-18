# OZ-UI

Data Intelligence Command Center & Digital Mission Control Framework.

A browser-based OS-style interface with windows, apps, themes, vibes, and real-data modules.

---

## Quick Start

```bash
npm install
cp .env.example .env   # then fill in your API keys
npm run dev            # http://localhost:3000
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your keys:

```env
VITE_COINLAYER_API_KEY=your_api_key_here
```

**Never commit `.env` to version control.**

---

## API Modules

| Module | API | Auth | Cache |
|--------|-----|------|-------|
| Crypto Monitor | Coinlayer | API key required | 6 hours |
| Crypto Monitor (rich) | CoinGecko | None | 30 min |
| Weather Center | Open-Meteo | None | 1 hour |
| Country Intel | REST Countries | None | 24 hours |
| Global Events | USGS Earthquake | None | 15 min |

**Only Coinlayer requires an API key.** All other services work out of the box.

---

## Coinlayer Setup (Crypto Monitor)

1. Create a free account at [coinlayer.com](https://coinlayer.com)
2. Copy your API key from the dashboard
3. Add it to `.env` as `VITE_COINLAYER_API_KEY`
4. Launch the Crypto Monitor app from the Dock

Free plan limits:
- 100 requests/month
- The app caches responses for 6 hours, keeping usage around 4 requests/day max

---

## Project Structure

```
src/
  os/           TopSystemBar, ControlCenter, Dock, WindowManager, Desktop
  apps/         Files, Dashboard, Settings, CryptoMonitor
  themes/       tokens.ts (5 themes), ThemeProvider.tsx
  vibes/        types.ts (3 vibes), VibeProvider.tsx
  stores/       themeStore, windowStore, appsStore
  services/
    apis/       apiCache.ts, apiTypes.ts, coinlayerService.ts
  hooks/        useOnClickOutside
  styles/       reset.css, globals.css
```

---

## Stack

- React 19 + Vite 7 + TypeScript
- Zustand 5 (state + persistence)
- Framer Motion 12 (animations)
- CSS Modules + CSS custom properties (design tokens)

---

## Build

```bash
npm run build
npm run preview
```
