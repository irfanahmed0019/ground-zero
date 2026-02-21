# GroundZero

Hybrid Cloud + LAN Emergency Operations System.

GroundZero is a disaster-response coordination platform designed to operate in two modes:
- Cloud mode for connected operations and centralized workflows
- LAN mode for resilient local operations when internet connectivity is degraded or unavailable

## Architecture Overview

GroundZero uses a hybrid architecture:
- Frontend: static SPA assets (React + Vite build output)
- LAN API + realtime: Node.js + Express + WebSocket server in `lan-server/`
- Local persistence: SQLite (`lan-server/lan.db`) for offline-first continuity
- Deployment targets:
  - Netlify/Vercel/GitHub Pages for static hosting
  - Local LAN server for emergency offline collaboration

## Repository Layout

- `lan-server/` - LAN runtime service (API + WebSocket + SQLite)
- `assets/` - frontend static assets used by hosted build
- `start-lan.sh` - local startup script for LAN mode
- `README-LAN-NETLIFY.txt` - quick deploy/run notes

## Setup Instructions

### Prerequisites

- Node.js 20+
- npm

### Run LAN Mode Locally

```bash
cd /home/temp/code
./start-lan.sh
```

Open:
- Local machine: `http://localhost:3000`
- Other devices on same network: `http://<your-lan-ip>:3000`

### Run LAN Server Manually

```bash
cd /home/temp/code/lan-server
npm install
npm start
```

## LAN Mode

LAN mode is intended for field resilience:
- Serves the app locally over port `3000`
- Provides local REST endpoints under `/api/*`
- Provides realtime device messaging over WebSocket
- Stores operational state locally in SQLite for continuity

## Cloud Mode

Cloud mode is intended for normal connected operations:
- Frontend static app can be deployed to Netlify, Vercel, or GitHub Pages
- Routing is SPA-friendly via `_redirects`/rewrites
- Internet-backed workflows can be used when available

## Deployment Notes

### Netlify

- Drag and drop `code.zip` or `/home/temp/code`
- Static content is served from repository root

### Vercel / GitHub

- This repository is prepared for professional source control and CI/CD onboarding
- Add remote and push when ready

## License

MIT (see `LICENSE`)
