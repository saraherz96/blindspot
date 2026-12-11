# BlindSpot — Frontend

Private Discovery Intelligence UI for the BlindSpot FastAPI backend (Relate by Neo4j hackathon).

React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · React Router · Axios · Cytoscape.js · Motion · Recharts · Lucide.
No CDN assets, analytics or external AI services — everything runs against the local API.

## Run

```bash
# 1. Backend (from repo root)
cd backend && uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Ollama with at least one model, e.g.
ollama pull qwen2.5:3b

# 3. Frontend
cd frontend
npm install
npm run dev          # http://127.0.0.1:5173 (port must stay 5173: backend CORS allows it)
```

Optional: copy `.env.example` to `.env` and set `VITE_API_URL` (default `http://127.0.0.1:8000`).

## Structure

- `src/lib/api.ts` — typed service layer (single source for endpoints, timeouts, error normalization)
- `src/lib/types.ts` — types mirroring `backend/app/schemas/*.py`
- `src/state/` — system status, project intelligence store (stale-response guarded), discovery pipeline, toasts
- `src/components/graph/GraphCanvas.tsx` — Cytoscape graph (element diffing, stable layouts, impact highlighting)
- `src/pages/` — Overview, Projects, Discovery, Graph, BlindSpots, Questions, Timeline, Privacy, Settings

## Data handling notes

- Client conversations are kept in memory only; only the selected project ID is stored in `localStorage`.
- BlindSpot detection (`POST …/detect`, mutating) runs only at explicit refresh points: project selection,
  after the discovery pipeline, after an answer, or via "Re-run detection". Answer overrides are preserved by the backend.
