# CodeXbase Backend — Django + DRF + PostgreSQL

Standalone **Django 5 + Django REST Framework + PostgreSQL** backend matching the React (Vite) frontend contract in `../src/components/api.ts`.

## Features Included
- **PostgreSQL ORM & Migrations**: Custom email-authenticated `User`, `LoginEvent`, `Topic`, `Question`, `RelicCard`, `ProgressAttempt`, `BossSession`, `UserRelic`, `RelicAuditLedger`, and `SkillCastEvent`.
- **Django Admin Panel (`/admin/`)**: Full CRUD for **Questions**, **Relic Cards**, **Topics**, and read-only inspection of **User Logins**, **Progress Attempts**, **Boss Sessions**, and **Relic Audit Ledger**.
- **Server-Authoritative Game Engine**:
  - Multi-language grader (`python`, `sql`, `html_css`, `javascript`) that never leaks `canonical_answer` or `full_solution` in public serializers.
  - Atomic `select_for_update()` Boss Trial grading & Relic minting.
  - Fair-play Relic Skill lockouts in Boss Arena & 10-Flag CTF Arena.
  - Rolling 10-attempt Adaptive Practice difficulty router (`L1` / `L2` / `L3`).
- **92 Questions + 3 Relic Cards Seeded**: `python manage.py seed_curriculum` loads the complete curriculum from `data/curriculum_seed.json`.

## Quick Start (Local PostgreSQL or Docker)

1. Copy `.env.example` to `.env` and fill in `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD`.
2. Start PostgreSQL and Django:

```bash
cd codexbase-backend
docker compose up --build
```

Or without Docker (with a local PostgreSQL instance running):

```bash
cd codexbase-backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_curriculum
python manage.py createsuperuser
python manage.py runserver 8000
```

3. Open Django Admin CRUD at `http://localhost:8000/admin/`.

## Connecting the React (Vite) Frontend

In the root React project `.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

The React `api.ts` client automatically sends session cookies (`credentials: 'include'`) and attaches the `X-CSRFToken` header from Django's `csrftoken` cookie on mutations.
