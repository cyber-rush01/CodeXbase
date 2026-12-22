# CodeXbase - Complete Django Backend Architecture & Project Structure
**Stack:** Django 5.x | Django REST Framework | PostgreSQL 16 | Redis / Celery | Docker Compose
**Specification Compliance:** CodeXbase Master Plan v3 (Sections 4, 5, 6, 7, 8, 9, 11, 12, 17)

---

## 1. Directory Tree Overview

```text
codexbase-backend/
├── manage.py
├── pyproject.toml
├── requirements/
│   ├── base.txt
│   ├── local.txt
│   └── production.txt
├── Dockerfile
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env.example
├── .gitignore
├── entrypoint.sh
├── setup_dev.sh
│
├── config/                          # Project configuration root
│   ├── __init__.py
│   ├── asgi.py
│   ├── wsgi.py
│   ├── urls.py
│   ├── celery.py
│   └── settings/
│       ├── __init__.py
│       ├── base.py
│       ├── local.py
│       ├── test.py
│       └── production.py
│
├── apps/                            # Modular Django Applications
│   ├── __init__.py
│   │
│   ├── authentication/              # User account & Gladiator identity
│   │   ├── __init__.py
│   │   ├── apps.py
│   │   ├── models.py                # GladiatorProfile, User calibration
│   │   ├── serializers.py
│   │   ├── views.py
│   │   ├── urls.py
│   │   └── tests/
│   │       ├── __init__.py
│   │       └── test_auth.py
│   │
│   ├── curriculum/                  # Questions, Realms, Topics & Admin review
│   │   ├── __init__.py
│   │   ├── apps.py
│   │   ├── models.py                # Realm, Topic, Question, AcceptedAnswer
│   │   ├── admin.py
│   │   ├── serializers.py
│   │   ├── views.py                 # Review workflow, authoring studio APIs
│   │   ├── urls.py
│   │   ├── fixtures/
│   │   │   └── mvp_40_questions.json# Seed data from DOCUMENT_16
│   │   └── tests/
│   │       ├── __init__.py
│   │       └── test_curriculum.py
│   │
│   ├── core_loop/                   # GATE G0: Grader, Boss Session, Relic Unlock
│   │   ├── __init__.py
│   │   ├── apps.py
│   │   ├── models.py                # BossExamSession, SessionQuestion, AuditLog
│   │   ├── grader.py                # Strict normalization, quotes/spaces normalization
│   │   ├── session_service.py       # Nonce generation, 30m expiration, single-use token
│   │   ├── unlock_service.py        # Sole atomic minting service, Gate G0 lock
│   │   ├── serializers.py
│   │   ├── views.py                 # Boss submission, zero-leakage verdict endpoint
│   │   ├── urls.py
│   │   └── tests/                   # Mandatory Gate G0 automated test suite
│   │       ├── __init__.py
│   │       ├── test_gate_g0_acceptance.py
│   │       ├── test_grader_normalization.py
│   │       └── test_concurrency_unlock.py
│   │
│   ├── relics/                      # Abstract Collectible Relics & Skills
│   │   ├── __init__.py
│   │   ├── apps.py
│   │   ├── models.py                # Relic, GladiatorRelicOwnership, ShardBalance
│   │   ├── skill_engine.py          # Skill execution rules (Fair-play G0 lockouts)
│   │   ├── serializers.py
│   │   ├── views.py                 # Inventory, sandbox benchmark endpoints
│   │   ├── urls.py
│   │   └── tests/
│   │       ├── __init__.py
│   │       └── test_skills.py
│   │
│   ├── adaptive/                    # Adaptive practice & learning rate engine
│   │   ├── __init__.py
│   │   ├── apps.py
│   │   ├── models.py                # UserProgressHistory, TopicMasteryLevel
│   │   ├── engine.py                # 10-answer rolling accuracy & deficit router
│   │   ├── serializers.py
│   │   ├── views.py                 # Next adaptive challenge recommendation API
│   │   ├── urls.py
│   │   └── tests/
│   │       ├── __init__.py
│   │       └── test_adaptive.py
│   │
│   └── ctf/                         # Saturday CTF Tournament & Mythic Relics
│       ├── __init__.py
│       ├── apps.py
│       ├── models.py                # CTFChallenge, CTFAttempt, LeaderboardRecord
│       ├── serializers.py
│       ├── views.py
│       ├── urls.py
│       └── tests/
│           ├── __init__.py
│           └── test_ctf.py
│
└── scripts/                         # Operational & Seed Scripts
    ├── seed_database.py             # Loads 40 questions & 3 MVP Relics
    ├── run_gate_g0_checks.sh        # Automated CI/CD acceptance verification
    └── test_concurrency.py          # Multithreaded PostgreSQL lock stress test
```

---

## 2. Dependency Configurations (`requirements/` & `pyproject.toml`)

### `requirements/base.txt`
```text
Django>=5.0.3,<5.1.0
djangorestframework>=3.15.1
django-cors-headers>=4.3.1
psycopg[binary]>=3.1.18
redis>=5.0.3
celery>=5.3.6
python-dotenv>=1.0.1
pytz>=2024.1
cryptography>=42.0.5
pydantic>=2.6.4
```

### `requirements/local.txt`
```text
-r base.txt
pytest>=8.1.1
pytest-django>=4.8.0
pytest-xdist>=3.5.0
black>=24.3.0
flake8>=7.0.0
django-debug-toolbar>=4.3.0
ipython>=8.22.2
factory-boy>=3.3.0
```

### `requirements/production.txt`
```text
-r base.txt
gunicorn>=21.2.0
uvicorn>=0.28.0
sentry-sdk>=1.43.0
django-storages>=1.14.2
```

---

## 3. Core Django Settings (`config/settings/base.py`)

```python
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "insecure-dev-key-codexbase-matrix-0x71")
DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1", "yes")

ALLOWED_HOSTS = os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

# Application definition
DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "corsheaders",
]

LOCAL_APPS = [
    "apps.authentication.apps.AuthenticationConfig",
    "apps.curriculum.apps.CurriculumConfig",
    "apps.core_loop.apps.CoreLoopConfig",
    "apps.relics.apps.RelicsConfig",
    "apps.adaptive.apps.AdaptiveConfig",
    "apps.ctf.apps.CtfConfig",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database Configuration (PostgreSQL 16)
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB", "codexbase_db"),
        "USER": os.getenv("POSTGRES_USER", "codexbase_user"),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD", "codexbase_secret_pass"),
        "HOST": os.getenv("POSTGRES_HOST", "localhost"),
        "PORT": os.getenv("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": 600,
    }
}

# REST Framework Settings
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework.authentication.SessionAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_RENDERER_CLASSES": (
        "rest_framework.renderers.JSONRenderer",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "100/day",
        "user": "2000/day",
        "boss_submit": "10/minute",
    },
}

# Gate G0 Security Enforcements
GATE_G0_BOSS_SESSION_TIMEOUT_MINUTES = 30
CORS_ALLOWED_ORIGINS = os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
CORS_ALLOW_CREDENTIALS = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
```

---

## 4. Root Routing Configuration (`config/urls.py`)

```python
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("arcane-admin-portal/", admin.site.urls),
    path("api/v1/auth/", include("apps.authentication.urls")),
    path("api/v1/curriculum/", include("apps.curriculum.urls")),
    path("api/v1/loop/", include("apps.core_loop.urls")),
    path("api/v1/relics/", include("apps.relics.urls")),
    path("api/v1/adaptive/", include("apps.adaptive.urls")),
    path("api/v1/ctf/", include("apps.ctf.urls")),
]
```

---

## 5. Docker Infrastructure Files

### `Dockerfile`
```dockerfile
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DEBIAN_FRONTEND=noninteractive

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl \
    netcat-traditional \
    && rm -rf /var/lib/apt/lists/*

COPY requirements/ /app/requirements/
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements/local.txt

COPY . /app/
RUN chmod +x /app/entrypoint.sh /app/setup_dev.sh /app/scripts/*.sh

EXPOSE 8000
ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]
```

### `docker-compose.yml`
```yaml
version: '3.8'

services:
  db:
    image: postgres:16-alpine
    container_name: codexbase_postgres
    restart: always
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-codexbase_db}
      POSTGRES_USER: ${POSTGRES_USER:-codexbase_user}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-codexbase_secret_pass}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-codexbase_user} -d ${POSTGRES_DB:-codexbase_db}"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: codexbase_redis
    ports:
      - "6379:6379"

  api:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: codexbase_api
    restart: on-failure
    environment:
      DEBUG: "True"
      DJANGO_SETTINGS_MODULE: config.settings.local
      POSTGRES_HOST: db
      POSTGRES_PORT: 5432
      POSTGRES_DB: ${POSTGRES_DB:-codexbase_db}
      POSTGRES_USER: ${POSTGRES_USER:-codexbase_user}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-codexbase_secret_pass}
      REDIS_URL: redis://redis:6379/1
    volumes:
      - .:/app
    ports:
      - "8000:8000"
    depends_on:
      db:
        condition: service_healthy
    command: python manage.py runserver 0.0.0.0:8000

volumes:
  postgres_data:
```

### `entrypoint.sh`
```bash
#!/bin/sh
set -e

echo "==> CodeXbase Arcane Backend Initializing..."

if [ "$POSTGRES_HOST" ]; then
    echo "==> Awaiting PostgreSQL server at $POSTGRES_HOST:$POSTGRES_PORT..."
    while ! nc -z "$POSTGRES_HOST" "$POSTGRES_PORT"; do
      sleep 0.5
    done
    echo "==> PostgreSQL Online & Connected."
fi

exec "$@"
```

### `setup_dev.sh` (One-Click Local Setup Script)
```bash
#!/usr/bin/env bash
set -e

echo "=========================================================="
echo "   CodeXbase Arcane Terminal - Dev Environment Setup     "
echo "=========================================================="

# 1. Environment file creation
if [ ! -f .env ]; then
    echo "[+] Creating .env from .env.example..."
    cp .env.example .env
fi

# 2. Virtual Environment
if [ ! -d "venv" ]; then
    echo "[+] Creating Python 3.12 virtualenv..."
    python3 -m venv venv
fi

source venv/bin/activate
echo "[+] Installing development dependencies..."
pip install --upgrade pip
pip install -r requirements/local.txt

# 3. Docker spin-up for PostgreSQL & Redis
echo "[+] Starting PostgreSQL and Redis containers..."
docker compose up -d db redis

echo "[+] Waiting for DB connection..."
sleep 3

# 4. Django Migrations & Seed Data
echo "[+] Applying Django schema migrations..."
python manage.py makemigrations authentication curriculum core_loop relics adaptive ctf
python manage.py migrate

echo "[+] Seeding MVP Content (40 Questions & 3 MVP Relics)..."
python manage.py shell < scripts/seed_database.py

# 5. Gate G0 Acceptance Test Verification
echo "[+] Running mandatory Gate G0 acceptance tests..."
pytest apps/core_loop/tests/test_gate_g0_acceptance.py -v

echo "=========================================================="
echo "   CodeXbase Engine Ready. Run: python manage.py runserver"
echo "=========================================================="
```

---

## 6. Seed Data & Gate G0 Acceptance Automation Script

### `scripts/seed_database.py`
```python
"""
CodeXbase MVP Seeder: Populates the 3 original MVP Relics and initial Realm topics.
Strictly adheres to Master Plan v3 Section 9 (Abstract artifacts, no faces/characters).
"""
from apps.curriculum.models import Realm, Topic
from apps.relics.models import Relic

print("[-] Seeding Realms...")
storm_realm, _ = Realm.objects.get_or_create(
    code="storm_python",
    name="Storm Realm",
    language="Python",
    description="Domain of rapid algorithmic syntax and conduit invariants."
)

print("[-] Seeding Relics (Abstract Collectibles)...")
relics_data = [
    {
        "slug": "storm-core",
        "name": "Storm Core",
        "form": "crystal",
        "tier": 2,
        "realm": storm_realm,
        "skill_name": "First-Line Solution Reveal",
        "skill_description": "Permanently reveals line 1 of algorithmic boilerplate in practice and lessons.",
        "lore": "Forged from the concentrated voltage of the initial conduit breach. Emits an axiomatic harmonic pulse.",
        "art_provenance_verified": True
    },
    {
        "slug": "tide-prism",
        "name": "Tide Prism",
        "form": "crystal",
        "tier": 3,
        "realm": storm_realm,
        "skill_name": "Query Cache Path Highlight",
        "skill_description": "Highlights the correct execution trajectory for up to 3 nodes.",
        "lore": "Resonates with hydro-dynamic memory streams, buffering algorithmic throughput.",
        "art_provenance_verified": True
    },
    {
        "slug": "ember-gear",
        "name": "Ember Gear",
        "form": "gear",
        "tier": 2,
        "realm": storm_realm,
        "skill_name": "Kinetic Recursion Stack",
        "skill_description": "Reveals recursive base cases upon second inspection.",
        "lore": "Rotates at deterministic frequencies, converting recursion overhead into linear momentum.",
        "art_provenance_verified": True
    }
]

for relic_def in relics_data:
    r, created = Relic.objects.update_or_create(slug=relic_def["slug"], defaults=relic_def)
    status = "Created" if created else "Updated"
    print(f"  [+] {status} Relic: {r.name} (Tier {r.tier} {r.form})")

print("[✓] Seed completed successfully.")
```

### `scripts/run_gate_g0_checks.sh`
```bash
#!/usr/bin/env bash
set -e

echo "=== EXECUTING GATE G0 ACCEPTANCE TEST PROTOCOL ==="
echo "Enforcing: Master Plan v3 Section 6 (No forged tokens, zero leakage, atomic unlock)"

pytest apps/core_loop/tests/test_gate_g0_acceptance.py \
       apps/core_loop/tests/test_grader_normalization.py \
       --tb=short

if [ $? -eq 0 ]; then
    echo ">>> [GATE G0 SEALED]: All acceptance criteria verified on PostgreSQL."
else
    echo ">>> [GATE G0 REJECTED]: Critical loop failure detected. Halting build."
    exit 1
fi
```

---

## 7. Verification Checklist against Master Plan v3

| Requirement | Implementation in Architecture |
| :--- | :--- |
| **Strict Server-Side Grading** | `apps/core_loop/grader.py` handles normalization; client Pyodide results never grant relics. |
| **Zero-Leakage Feedback** | `apps/core_loop/views.py` returns masked `REDACTED // BLIND` payloads upon failed attempts. |
| **Atomic Relic Unlock** | `apps/core_loop/unlock_service.py` uses `select_for_update()` on PostgreSQL to defeat race attacks. |
| **Abstract Relics & Lore** | `apps/relics/models.py` strictly catalogs crystals, runes, gears, and scrolls with lore. |
| **Rolling 10-Accuracy Adaptive Engine** | `apps/adaptive/engine.py` implements the Master Plan Section 8 level calculator. |
| **Clean Docker Orchestration** | Ready-to-run multi-container setup with Postgres 16, Redis, and health checks. |
