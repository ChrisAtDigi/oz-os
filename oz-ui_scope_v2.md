# OZ-UI Scope Document

## Project: OZ-UI -- Data Intelligence Command Center & Digital Mission Control Framework

------------------------------------------------------------------------

# 1. Project Overview

**OZ-UI** is a web-based platform that provides a **desktop-like
operating system interface in the browser**.\
It will serve two primary purposes:

1.  **Data Intelligence Command Center**
2.  **Digital Mission Control Framework** for building command-center
    style applications.

The platform will combine:

-   **OS-style UI**
-   **3D visualization**
-   **Real-time data dashboards**
-   **Multi-window workspace**
-   **Extensible app framework**

The goal is to create a **clean, sleek, and modern interface** that
allows users to interact with complex systems and datasets in a natural,
multi-tasking environment.

------------------------------------------------------------------------

# 2. Core Philosophy

OZ-UI is built around the idea that complex systems are better managed
through **multi-view environments** rather than single-page interfaces.

Key principles:

-   **Desktop-style interaction**
-   **Modular apps**
-   **Live data visualization**
-   **Real-time system awareness**
-   **Elegant UI with strong UX discipline**

------------------------------------------------------------------------

# 3. Platform Objectives

The platform will be used for:

-   Learning advanced UI architecture
-   Experimenting with 3D interfaces
-   Building complex dashboards
-   Creating command center applications
-   Developing reusable OS-style UI frameworks

------------------------------------------------------------------------

# 4. Platform Architecture

OZ-UI consists of five major layers.

### 1. Desktop Layer

Wallpaper, widgets, desktop icons.

### 2. System Chrome

Top system bar and bottom dock.

### 3. Window Manager

Manages multi-window applications.

### 4. Application Layer

Individual apps (files, dashboards, 3D globe, etc.)

### 5. Data Layer

APIs, real-time feeds, analytics sources.

**Active integrations:**

-   **NYFI API** — NYSHEX Freight Index data (weekly transaction-based
    ocean freight rates by trade lane). See Section 18.

------------------------------------------------------------------------

# 5. Core UI System

## Desktop Environment

Features:

-   Wallpaper system
-   Widget placement
-   Context menu
-   Desktop icons
-   Background visual effects

------------------------------------------------------------------------

## Top System Bar

Inspired by GNOME.

Layout:

Left: - Activities / App menu

Center: - Time and date

Right: - System icons - Battery - WiFi - Notifications

Clicking system icons opens the **Control Center dropdown**.

------------------------------------------------------------------------

## Control Center Dropdown

Panel contains:

-   Brightness slider
-   Volume slider
-   WiFi toggle
-   Bluetooth toggle
-   Dark mode toggle
-   Power mode toggle
-   System status items

Design: - Rounded card - Elevated shadow - Clean grouped layout

------------------------------------------------------------------------

## Bottom Dock / Taskbar

Centered **pill-style dock**.

Features:

-   Pinned applications
-   Running application indicators
-   Active app highlight
-   Hover scaling animation
-   Launch bounce animation

Structure:

Left: system apps\
Center: user apps\
Right: system tray

------------------------------------------------------------------------

# 6. Window Manager

The window manager is the heart of the system.

Capabilities:

-   Open apps in windows
-   Drag windows
-   Resize windows
-   Focus stacking
-   Minimize
-   Maximize
-   Close

Future additions:

-   Window snapping
-   Split view
-   Workspaces

------------------------------------------------------------------------

# 7. Core Applications

## Files App

Explorer-style interface.

Layout:

Left sidebar: - Home - Documents - Downloads - Pictures - Devices

Right panel: - Folder grid - File previews - Sorting

------------------------------------------------------------------------

## Dashboard App

Primary analytics interface.

Features:

-   Charts
-   Data filtering
-   Drill-down panels
-   Data tables

------------------------------------------------------------------------

## Globe Visualization

3D interactive globe.

Capabilities:

-   Rotating Earth
-   Location markers
-   Data overlays
-   Event animations

**NYFI Integration:**

-   Trade lane arcs connecting origin and destination port regions
-   Arc colour and thickness driven by live NYFI index values
-   Hover tooltip showing current index value per corridor
-   Animated pulse on high-volatility lanes

Potential libraries:

-   Three.js
-   Globe.gl

------------------------------------------------------------------------

## System Monitor

Displays:

-   CPU
-   Memory
-   Network
-   Data throughput

------------------------------------------------------------------------

## Logs Console

Terminal-style viewer for system events.

------------------------------------------------------------------------

## NYFI Markets App *(new)*

Dedicated freight intelligence application powered by the NYFI API.

Launched from the dock as a first-class OZ-UI application, opening in
its own resizable, draggable window.

**Window layout:**

-   Left sidebar: trade lane selector (TPEB, FEUSWC, etc.)
-   Main panel: tabbed view — Chart / Benchmark / AI Analysis
-   Header bar: date range picker, container type filter (40GP/HC etc.)

**Chart Tab:**

-   Line chart of NYFI index values over selected date range
-   Per-trade-lane filtering
-   Visual markers for significant week-on-week movements
-   Powered by ECharts or Recharts (aligned with existing stack)

**Benchmark Tab:**

-   User inputs their contracted rate for a given lane
-   Side-by-side comparison against the NYFI index for the same period
-   Delta displayed as a percentage — overpaying or underpaying vs market
-   Visual indicator: green (below market), amber (at market), red
    (above market)

**AI Analysis Tab:**

-   Passes the last N weeks of NYFI data for the selected trade lane to
    the Anthropic API
-   Returns a natural language summary: trend direction, volatility
    assessment, notable anomalies
-   Displayed as a styled report card within the window
-   User can ask follow-up questions in a simple chat input

------------------------------------------------------------------------

## NYFI Desktop Widget *(new)*

A compact desktop widget showing a live snapshot of key freight indices.

Displayed directly on the OZ-UI desktop surface (draggable, resizable).

Contents:

-   2--3 headline trade lanes (e.g. TPEB, FEUSWC, TPWB)
-   Current index value + week-on-week delta
-   Sparkline for the last 8 weeks
-   Clicking the widget launches the NYFI Markets App

------------------------------------------------------------------------

# 8. Data Intelligence Command Center

This environment allows users to monitor complex systems.

Example modules:

-   Global activity map
-   System telemetry
-   Alert monitoring
-   Data streams
-   Performance metrics
-   **Ocean freight rate monitor (NYFI)** *(new)*

Key capabilities:

-   Live data feeds
-   Historical analysis
-   Drill-down investigation
-   Multi-window comparison

**NYFI Command Center Module:**

Displays a condensed freight rate overview panel within the broader
command center layout. Intended for ambient awareness rather than deep
analysis (the NYFI Markets App handles that).

Contents:

-   Current NYFI values across all available trade lanes
-   Week-on-week change indicators
-   Volatility status badge per lane (Stable / Elevated / High)
-   Link to open full NYFI Markets App window

------------------------------------------------------------------------

# 9. Digital Mission Control Framework

OZ-UI will act as a **framework for building mission-control
platforms**.

Possible applications:

-   AI operations center
-   Financial analytics workstation
-   DevOps monitoring platform
-   Cybersecurity operations center
-   IoT command center
-   **Ocean freight operations center** *(NYFI as reference integration)*

Developers will be able to create **apps that plug into the OS
environment**.

------------------------------------------------------------------------

# 10. Vibe System (UI Personalities)

OZ-UI supports multiple **visual interface personalities** called
*Vibes*.

## Vibe A --- GNOME Cards

Characteristics:

-   Dark theme
-   Card-based widgets
-   Solid panels
-   Minimal blur
-   GNOME-style top bar
-   Pill-centered dock

------------------------------------------------------------------------

## Vibe B --- Playful Tiles

Characteristics:

-   Bright colors
-   Tile modules
-   Slightly thicker UI components
-   Playful motion animations

------------------------------------------------------------------------

## Vibe C --- macOS Frosted

Characteristics:

-   Frosted glass windows
-   Soft blur effects
-   Floating panels
-   Mac-style window controls

------------------------------------------------------------------------

# 11. Theme System (Color Palettes)

Themes control color tokens and wallpapers.

Themes are separate from vibes.

Users can combine:

-   Any vibe
-   Any theme

------------------------------------------------------------------------

## Theme 01 --- Cotton Cherry

Primary colors:

Cotton Cloud: **#94DEFF**\
Glossy Cherry: **#FF277F**

Usage:

-   Cotton Cloud → backgrounds
-   Glossy Cherry → accents

------------------------------------------------------------------------

## Placeholder Themes

These will be defined later.

-   Midnight Neon
-   Sage Quartz
-   Amber Graphite
-   Mono Minimal

------------------------------------------------------------------------

# 12. Design Tokens

Themes define CSS variables.

Example tokens:

--color-bg\
--color-panel\
--color-text\
--color-muted\
--color-accent

Other tokens:

--radius-sm\
--radius-md\
--radius-lg

--blur-level

--shadow-soft\
--shadow-strong

------------------------------------------------------------------------

# 13. Motion Design

Animations should be clean and subtle.

Typical durations:

150ms -- 220ms

Examples:

-   Window open scale
-   Dock hover
-   Panel slide
-   Toggle transitions

------------------------------------------------------------------------

# 14. UX Standards

The interface must maintain:

-   Clean visual hierarchy
-   Minimal clutter
-   Strong readability
-   Consistent spacing
-   Predictable interactions

Avoid:

-   Excessive animation
-   Overly bright palettes
-   Unnecessary complexity

------------------------------------------------------------------------

# 15. Technology Stack (Proposed)

Frontend:

-   React
-   Vite
-   TypeScript

State management:

-   Zustand

Animation:

-   Framer Motion

3D:

-   Three.js
-   Globe.gl

Charts:

-   ECharts or Recharts

**Data & API (additions for NYFI):**

-   **`/lib/nyfi.ts`** — typed NYFI API client
-   **Next.js API routes** — server-side proxy (keeps API key private,
    handles caching)
-   **Anthropic SDK** — AI analysis layer consuming NYFI data

------------------------------------------------------------------------

# 16. Future Ideas

Future platform capabilities may include:

-   Real-time streaming dashboards
-   AI agents controlling system apps
-   Multi-user collaboration
-   Plugin marketplace
-   MCP server exposing NYFI and other data sources to AI agents

------------------------------------------------------------------------

# 17. Project Goals

OZ-UI aims to become:

-   A learning platform
-   A UI experimentation lab
-   A reusable command center framework
-   A visually impressive portfolio project

------------------------------------------------------------------------

# 18. NYFI API Integration

## Overview

The NYSHEX Freight Index (NYFI) API provides weekly, transaction-based
ocean freight rate data across major global trade lanes. It is the first
active external data integration in OZ-UI and serves as the reference
implementation for how third-party data sources plug into the platform.

**API base URL:** `GET /dataapi.nyshex.com/index/v1/list`\
**Auth:** API key via `Authorization: ApiKey <key>` header\
**Format:** JSON\
**Cadence:** Weekly (data does not change intra-week)\
**Cost:** Free tier (public NYFI indices)

------------------------------------------------------------------------

## Architecture

```
OZ-UI (React + Vite + TypeScript)
│
├── /lib/nyfi.ts                    ← Typed NYFI API client
│   ├── NyfiClient class
│   ├── fetchIndices(params)
│   └── TypeScript interfaces for all response objects
│
├── /api/nyfi/index.ts              ← Server-side proxy route
│   ├── Hides API key from client
│   ├── Accepts startDate, endDate, indexNames params
│   ├── In-memory cache (weekly TTL — data only changes once/week)
│   └── Returns typed NyfiResponse JSON
│
├── /api/nyfi-ai/index.ts           ← AI analysis endpoint
│   ├── Fetches NYFI data for requested lane + range
│   ├── Constructs prompt with data context
│   ├── Calls Anthropic API (claude-sonnet)
│   └── Returns structured analysis response
│
├── /store/nyfiStore.ts             ← Zustand store
│   ├── selectedLane
│   ├── dateRange
│   ├── cachedData (by lane + range key)
│   └── loading / error states
│
└── /apps/nyfi/
    ├── NyfiMarketsApp.tsx          ← Main app window (Chart / Benchmark / AI)
    ├── NyfiChart.tsx               ← ECharts line chart component
    ├── NyfiBenchmark.tsx           ← Rate comparison component
    ├── NyfiAiAnalysis.tsx          ← AI summary + chat component
    └── NyfiWidget.tsx              ← Compact desktop widget
```

------------------------------------------------------------------------

## TypeScript Data Model

```typescript
// Core index value
interface NyfiValue {
  type?: string;      // e.g. "40GP/HC"
  value: number;      // Rate in USD
  message: string | null;
}

// Sub-index (e.g. Far East to USWC within TPEB)
interface NyfiSubIndex {
  index: string;       // e.g. "Far East to USWC"
  abbreviation: string; // e.g. "FEUSWC"
  values: NyfiValue[];
}

// Top-level trade lane index
interface NyfiIndex {
  index: string;         // e.g. "TRANS-PACIFIC EASTBOUND"
  abbreviation: string;  // e.g. "TPEB"
  values: NyfiValue[];
  subIndices: NyfiSubIndex[];
}

// Weekly timeframe
interface NyfiTimeframe {
  timeframe: string;    // Format: "YYYY-WW" e.g. "2024-21"
  publishDate: string;  // Format: "YYYY-MM-DD"
  indices: NyfiIndex[];
}

// Full API response
interface NyfiResponse {
  timeframes: NyfiTimeframe[];
}
```

------------------------------------------------------------------------

## API Route — Caching Strategy

NYFI data is published once per week. Re-fetching on every client
request is wasteful. The server-side proxy caches responses with a
weekly TTL keyed by `lane + startDate + endDate`.

Cache key format: `nyfi:{indexName}:{startDate}:{endDate}`

On cache hit → return cached data immediately.\
On cache miss → fetch from NYFI API, store, return.

This keeps the integration fast and well within any API rate limits.

------------------------------------------------------------------------

## Build Phases

### Phase 1 — Core Integration *(foundational)*

Deliverables:

-   `/lib/nyfi.ts` — NYFI client with full TypeScript types
-   `/api/nyfi/index.ts` — server-side proxy with caching
-   Zustand store for NYFI state management
-   Environment variable: `NYFI_API_KEY`

Acceptance criteria:

-   API key never exposed to the client bundle
-   All response objects fully typed
-   Cache prevents redundant API calls within the same week

------------------------------------------------------------------------

### Phase 2 — UI Components *(visualisation)*

Deliverables:

-   `NyfiMarketsApp.tsx` — full app window with tab navigation
-   `NyfiChart.tsx` — line chart, date range filtering, lane selection
-   `NyfiBenchmark.tsx` — contracted rate input + delta visualisation
-   `NyfiWidget.tsx` — desktop widget with sparkline + live values
-   Globe integration — trade lane arcs driven by NYFI data

Acceptance criteria:

-   App opens in OZ-UI window manager (draggable, resizable)
-   Widget is placeable on the desktop surface
-   Charts respect active theme tokens (`--color-accent`, etc.)
-   Globe arcs update when NYFI data refreshes

------------------------------------------------------------------------

### Phase 3 — AI Analysis Layer *(intelligence)*

Deliverables:

-   `/api/nyfi-ai/index.ts` — Anthropic API endpoint
-   `NyfiAiAnalysis.tsx` — AI summary card + follow-up chat input
-   Prompt template incorporating selected lane, date range, and index
    values

Acceptance criteria:

-   AI summary generated on tab open for selected lane
-   Follow-up questions answered in context of loaded NYFI data
-   Response displayed within the NYFI Markets App window
-   Graceful error state if AI endpoint is unavailable

------------------------------------------------------------------------

### Phase 4 — MCP Server *(future / optional)*

If conversational AI querying of NYFI data is needed across the broader
OZ-UI platform (e.g. an AI assistant that can pull freight data on
demand), the `/lib/nyfi.ts` client can be wrapped as an MCP tool.

The `/api/nyfi/index.ts` proxy logic maps directly onto an MCP tool
handler — no rebuild required, only a thin adapter layer.

This phase is deferred until conversational AI use cases are confirmed.

------------------------------------------------------------------------

## Environment Variables

```
NYFI_API_KEY=nyx_xxxxxxxxxxxx
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
```

Both are server-side only. Never exposed to the client bundle.

------------------------------------------------------------------------

## Known Constraints

-   NYFI data is weekly — not suitable for real-time tick-by-tick
    displays. Charts should communicate weekly cadence clearly in the UI.
-   Free tier returns all public indices. PRO tier (extended datasets)
    requires a direct arrangement with NYSHEX.
-   The `indexNames` query param uses full lane name strings (e.g.
    `TRANS-PACIFIC EASTBOUND`) — these should be stored as constants,
    not hardcoded inline.
-   The `timeframe` field uses `YYYY-WW` ISO week format — week number
    logic must account for year-boundary edge cases (week 52/53 → week
    1).
