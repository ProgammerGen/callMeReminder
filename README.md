# Call Me Reminder — Monorepo

This repository contains a FastAPI backend and a Next.js frontend for the "Call Me Reminder" application. The backend schedules outbound calls via VAPI (or Twilio) and exposes a REST API and optional Socket.IO-based real-time updates. The frontend is a Next.js (App Router) client that consumes the API and connects to the backend via WebSockets for live updates.

**This README covers:** local development, tests, Docker (compose), environment variables, common troubleshooting steps (VAPI/Twilio and WebSockets), and useful commands.

---

**Requirements**

- **macOS / Linux / Windows WSL**: development machine
- **Python 3.11** (backend)
- **Node 18+ & npm** (frontend)
- **Docker & Docker Compose** (optional, recommended for full stack run)

---

**Repository layout (important files)**

- `backend/` — FastAPI app (entrypoint: `backend/app/main.py`) and `requirements.txt`.
- `frontend/` — Next.js app (App Router) and `package.json`.
- `docker-compose.yml` — Compose setup for `db` (sqlite), `backend`, and `frontend`.
- `backend/Dockerfile`, `frontend/Dockerfile`, `sqlite/Dockerfile` — container images.
- `frontend/components/*`, `frontend/app/dashboard/page.tsx` — frontend UI.
- `backend/app/routers/vapi_webhook.py` — VAPI webhook processing.
- `backend/app/services/vapi_service.py` — VAPI/Twilio call plumbing.
- `backend/app/main.py` — FastAPI entry, Socket.IO setup (enabled via env).
- `backend/app/routers/debug.py` — diagnostic endpoint `/api/debug/twilio` (needs auth).

---

**Environment variables**

Create a `.env` in the project root (or set variables in your environment). See `.env.example` for the complete list. Key variables:

- `DATABASE_URL` — SQLAlchemy URL (default for compose: `sqlite+aiosqlite:////data/reminders.db`).
- `JWT_SECRET` — secret used for JWT authentication (required).
- `BACKEND_URL` — backend public URL (used in some integration payloads).
- `FRONTEND_URL` — frontend public URL (for CORS).
- `VAPI_API_KEY` — VAPI API key (if you plan to call VAPI).
- `VAPI_ASSISTANT_ID` — assistant id (optional).
- `VAPI_PHONE_NUMBER_ID` — VAPI-managed outbound phone number id (recommended).
- `TWILIO_ACCOUNT_SID` — Twilio account SID (if using Twilio as provider).
- `TWILIO_AUTH_TOKEN` — Twilio auth token.
- `TWILIO_PHONE_NUMBER` — Twilio phone number (E.164) to use for outbound calls.
- `WS_ENABLED` — `true` or `false` to enable Socket.IO on the backend.

Note: Do NOT commit `.env` to version control.

---

**Backend — Local development**

1. Create and activate a virtual environment in the `backend` folder:

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate   # zsh / bash
pip install -r requirements.txt
```

2. Create `.env` (copy from `.env.example`) and set `JWT_SECRET`, optional VAPI/Twilio keys.

3. Start the backend (auto-reload):

```bash
# from repository root
uvicorn app.main:app --reload --port 8000
```

4. Open API docs: `http://localhost:8000/docs`

5. Run backend tests:

```bash
cd backend
pytest
```

---

**Frontend — Local development**

1. Install dependencies and run dev server:

```bash
cd frontend
npm install
npm run dev
```

2. Open the app: `http://localhost:3000`

3. Build for production and start:

```bash
npm run build
npm run start
```

4. Run frontend unit tests:

```bash
npm run test
```

---

**Run full stack with Docker Compose**

1. Create a `.env` at the repo root with your secrets (example in `.env.example`).

2. Build and run everything:

```bash
docker compose up --build
```

3. Services (defaults):

- Frontend -> `http://localhost:3000`
- Backend -> `http://localhost:8000` (Swagger: `/docs`)

Notes:
- The compose setup mounts a named Docker volume `db_data` for the SQLite DB at `/data/reminders.db`.
- By default, in the compose file the backend has `WS_ENABLED=true` and the frontend `NEXT_PUBLIC_WS_URL=http://backend:8000` so Socket.IO connections work inside the compose network.

---

**WebSockets / Real-time updates**

- Backend Socket.IO is initialized when `WS_ENABLED=true` in backend env. It authenticates clients with the HTTP bearer token passed in the socket `auth` payload.
- Frontend client code is in `frontend/lib/websocket.ts`. The frontend connects when `NEXT_PUBLIC_WS_ENABLED=true` and `NEXT_PUBLIC_WS_URL` points to the backend socket server.
- The backend emits `reminder_updated` to the user's private room (`user:{user_id}`) when reminders change (e.g., VAPI webhook updates). The frontend listens for `reminder_updated` and invalidates queries.

---

**VAPI & Twilio troubleshooting (common issues we handled)**

- If you get `400 Bad Request` from `https://api.vapi.ai/call`, check backend logs — the app now logs VAPI's response JSON (status and body) which usually tells which field is invalid.
- If you see `Number Not Found on Twilio.`:
  - Confirm `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` match the account that owns `TWILIO_PHONE_NUMBER`.
  - There is a debug endpoint protected by auth to validate Twilio ownership: `GET /api/debug/twilio`. To call it:

```bash
# 1) get a token
curl -s -X POST http://localhost:8000/api/auth/login -H "Content-Type: application/json" -d '{"email":"you@example.com"}' | jq
# Copy access_token from response

# 2) call the debug endpoint
curl -H "Authorization: Bearer <ACCESS_TOKEN>" http://localhost:8000/api/debug/twilio
```

- If VAPI expects a VAPI-managed number, set `VAPI_PHONE_NUMBER_ID` in the `.env` (preferred) instead of providing a Twilio phone number.

---

**Migrations**

- This project has Alembic files in `backend/alembic/`. The app is currently configured to auto-create DB tables on startup (see `backend/app/database/database.py`). If you prefer to use migrations:

```bash
cd backend
alembic upgrade head
```

---

**Tips & troubleshooting**

- If the frontend logs `Couldn't find any pages or app directory` during Docker runs, ensure the Dockerfile copies the built app and source (we included a fix that copies the whole `/app` from the builder stage). For local dev use `npm run dev`.
- If Docker warns about unset env vars, create a `.env` file in the repo root. Docker Compose reads `.env` by default.
- Socket connection issues: ensure frontend `NEXT_PUBLIC_WS_URL` and backend `BACKEND_URL`/CORS are configured consistently and that the token used for socket auth is valid.

---

**Useful commands (summary)**

- Backend dev: `uvicorn app.main:app --reload --port 8000`
- Frontend dev: `cd frontend && npm run dev`
- Frontend build: `cd frontend && npm run build && npm start`
- Run tests: `cd backend && pytest` and `cd frontend && npm run test`
- Docker compose: `docker compose up --build`

--

**Local webhook testing (localtunnel)**

To expose your local backend to the internet for webhook testing (e.g. VAPI callbacks) you can use `localtunnel`.

1. Start a tunnel that forwards public traffic to your host port 8000 (choose a unique subdomain):

```bash
npx localtunnel --port 8000 --subdomain my-reminder-app
# Example output: "your url is: https://my-reminder-app.loca.lt"
```

2. Restart the backend with the public URL so the app builds webhook URLs correctly (replace with the URL from localtunnel):

```bash
export BACKEND_URL="https://my-reminder-app.loca.lt"
docker compose up --build 
```

### or, one-liner without export:

```bash
BACKEND_URL="https://my-reminder-app.loca.lt" docker compose up
```

Now VAPI (or Twilio) can POST to `https://my-reminder-app.loca.lt/api/vapi/webhook` and your local backend will receive events.

---

If you'd like, I can:

- Add a `Makefile` with common commands (`dev`, `build`, `docker-up`, `docker-down`).
- Add a `.env.example` file (I will add it) and a short `docs/` folder with debugging recipes.
- Add a small healthcheck to `docker-compose.yml` for the backend service.

Report issues or paste runtime logs and I will help iterate.
