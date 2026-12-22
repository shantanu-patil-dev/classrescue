# ClassRescue AI
### Intelligent Academic Timetable Recovery & Optimization Platform (AIgnite 2026)

> **"AI understands the disruption. The scheduling engine finds the solution. The validation engine guarantees that no new clash is introduced."**

ClassRescue AI is a full-stack academic operations platform that accepts natural-language timetable disruptions, analyzes academic impact, generates multiple ranked recovery strategies via a deterministic constraint-satisfaction solver, independently validates every proposed timetable against hard scheduling constraints, handles sequential disruptions without losing prior updates, and generates ready-to-share student notices.

---

## Architecture

- **Backend (`backend/`)** — Python 3.12 · FastAPI · Pydantic · SQLite
  - [`models.py`](backend/app/models.py) — Structured domain models
  - [`validator.py`](backend/app/validator.py) — Independent deterministic conflict-validation engine (interval-overlap checking for teacher/class/room double-booking, lab & equipment compatibility, capacity, subject qualification, full-session availability)
  - [`scheduler.py`](backend/app/scheduler.py) — Backtracking recovery engine, multi-strategy generator (Strategy A/B/C), transparent 100-point scoring rubric, Academic Impact Intelligence, and honest No-Solution diagnostics
  - [`nlp_parser.py`](backend/app/nlp_parser.py) — Structured JSON parser supporting English, Hindi, and Marathi keywords; optional Gemini API integration (`GEMINI_API_KEY`) with complete offline rule-based fallback
  - [`store.py`](backend/app/store.py) — Persistent SQLite state manager with full version snapshots, sequential disruption layering, undo/restore, notifications, and audit trail
  - [`seed_data.py`](backend/app/seed_data.py) — Conflict-free Demonstration Dataset (`Sahyadri Institute of Technology`, 5-day week, 9 faculty, 4 classes, 7 venues including 3 labs)
- **Frontend (`frontend/`)** — React 18 · TypeScript · Vite · Tailwind CSS · Lucide React · Recharts
  - Linear × Stripe inspired design system with off-white `#F8F9F7` canvas, pure white `#FFFFFF` surfaces, deep forest green `#176B50` primary accent, and optional charcoal dark theme.
  - 8 fully functional pages: **Command Center**, **Live Timetable**, **AI Recovery Assistant**, **What-If Simulator**, **Resource Intelligence**, **Notifications**, **Activity History**, and **Settings**.

---

## Quick Start

### Option 1: One-click script (Windows PowerShell)
```powershell
.\start.ps1
```

### Option 2: Manual terminals

**1. Backend (FastAPI on `http://127.0.0.1:8000`)**
```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**2. Frontend (Vite on `http://localhost:5173`)**
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

*(Optional)* Copy `backend/.env.example` to `backend/.env` and set `GEMINI_API_KEY` to enable Gemini NLU. Without a key, the app runs 100% locally using its deterministic rule-based parser.

---

## Automated Tests

Run the deterministic scheduling & validation test suite:
```powershell
python -m pytest backend/tests/test_engine.py -v
```

---

## Hackathon Live Demo Walkthrough

1. **Demo 1 — Faculty Leave:** Open **AI Recovery** and run `"Patil sir is on leave after 11 AM."`
   - Detects `Prof. Patil`, identifies **3 affected sessions** (`SY-B DSA`, `SY-A OS`, `SY-B DSA Lab` — 118 students), generates ranked strategies, previews **Before vs After** in the Digital Twin, and upon approval updates the timetable and generates 3 student notices.
2. **Demo 2 — Sequential Lab Failure:** Immediately run `"Lab 2 computers are unavailable today."`
   - Operates on the **already-updated** timetable, preserves `Prof. Patil`'s approved substitutions in `Lab 1`, and cleanly moves `SY-A DBMS Lab` from `Lab 2` to **`Lab 3`**.
3. **Demo 3 — No-Solution Detection:** In **Settings**, disable *"Allow time-slot rescheduling"* and run `"Sharma sir is on leave today."`
   - Detects that `Prof. Sharma` is the sole qualified Mathematics faculty and refuses to fabricate an unavailable substitute.
4. **Demo 4 — What-If Simulation:** Open **What-If Simulator** and run `"What happens if three teachers become unavailable tomorrow?"`
   - Evaluates the cascading impact in an isolated sandbox while leaving the live timetable completely untouched.
5. **Undo & Restore:** Open **Activity History** to inspect immutable audit entries, undo the last recovery, or restore `VER-001`.
