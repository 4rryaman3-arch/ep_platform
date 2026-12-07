# EP Platform: Enterprise Suite (MVP)

A modular enterprise platform with **Recruitment**, **Finance** and **ERP/Operations** modules, built on
**Django + DRF** (API) and **React + Vite** (UI). The React app is compiled into Django's static folder,
so a single Django process serves both the UI and the API.

**Default login:** `admin` / `admin` (superuser). Change it after first login (Profile → Change password).

## Quick start (Windows / PowerShell)

```powershell
scripts\setup.ps1      # venv, deps, migrate, seed roles+admin+demo data, build React into Django static
scripts\run.ps1        # http://127.0.0.1:8000   (scripts\run.ps1 -Port 8080 if 8000 is busy)
```

Manual equivalent:

```bash
cd backend
python -m venv .venv && .venv/Scripts/pip install -r requirements.txt   # (bin/ on Linux/macOS)
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py seed            # --no-demo for roles+admin only, --reset-admin to restore admin/admin
cd ../frontend && npm install && npm run build # emits to backend/static/frontend
cd ../backend && .venv/Scripts/python manage.py runserver
```

### Frontend development (hot reload + CORS)

```bash
cd backend && .venv/Scripts/python manage.py runserver      # API on :8000
cd frontend && npm run dev                                  # UI on :5173, calls :8000 cross-origin
```

`frontend/.env.development` points the UI at `http://localhost:8000/api`, so dev traffic goes through
**django-cors-headers** (allowed origins: `CORS_ALLOWED_ORIGINS`, default `localhost:5173`).
Production builds use same-origin `/api`.

## Architecture

```
backend/
  config/            settings (env-driven), urls (api/, django-admin/, SPA catch-all)
  apps/core/         Department, AuditLog, RBAC permission class, audited viewset mixin, dashboard, SPA view
  apps/accounts/     custom User, Role, permission catalog (rbac.py), JWT auth, users/roles API, `seed` command
  apps/recruitment/  JobPosting, Candidate, Application (pipeline stages), Interview
  apps/finance/      Account (chart of accounts), Transaction (ledger), Invoice + lines, Expense (approval flow)
  apps/erp/          Vendor, Product, StockMovement (immutable ledger), PurchaseOrder + lines (receive → stock)
  static/frontend/   ← compiled React build (index.html is used as the SPA template)
frontend/
  src/api/           axios client with JWT + automatic refresh-token rotation
  src/auth/          AuthContext: user, permissions, can(perm)
  src/modules/registry.jsx   declarative definition of every business screen
  src/components/    ResourcePage (list/search/filter/sort/paginate/export/CRUD/actions), forms, layout
  src/pages/         Login, Dashboard (KPIs + charts), Pipeline kanban, Profile
```

### Auth & RBAC

* **JWT** (SimpleJWT): `POST /api/auth/login/`, `/refresh/` (rotating + blacklisting), `/logout/`, `/me/`, `/change-password/`.
  Login is throttled (10/min) against brute force.
* **Permissions** are strings `<module>.<capability>` defined in `apps/accounts/rbac.py`:
  `recruitment.view|manage`, `finance.view|manage|approve`, `erp.view|manage`, `admin.users`, `admin.audit`.
  `manage` implies `view`. Superusers have everything.
* **Roles** bundle permissions and are assigned to users (many-to-many). Seeded roles: Administrator, HR Manager,
  Recruiter, Finance Manager, Accountant, Operations Manager, Auditor. Custom roles can be built in the UI with a permission matrix.
* **Enforcement** is server-side (`apps/core/permissions.RBACPermission`): each viewset declares `rbac_module`;
  reads need `.view`, writes need `.manage`, special actions map explicitly (e.g. expense approve → `finance.approve`).
  The UI hides navigation and buttons the user can't use, but the API is the source of truth.
* **Audit log**: every create/update/delete/workflow action and every login is recorded with user, IP and changed fields (passwords excluded).

Demo users (password `Password@123`): `hr.manager`, `recruiter`, `finance.manager`, `accountant`, `ops.manager`, `auditor`.

### Adding a module

1. `python manage.py startapp` under `apps/`, models inherit `core.models.TimeStampedModel`.
2. Viewsets extend `AuditedModelViewSet` and set `rbac_module = "<module>"`.
3. Add `<module>.view/manage` to `PERMISSION_CATALOG` in `rbac.py`.
4. Add resource entries to `frontend/src/modules/registry.jsx`. Routes, nav, forms and tables are generated.

## API

Interactive docs: **`/api/docs/`** (Swagger), schema: `/api/schema/`. Django admin: `/django-admin/`.

## Tests

```bash
cd backend && .venv/Scripts/python manage.py test apps
```

Covers login/refresh/logout-blacklist, RBAC isolation, read-only roles, expense approval permission,
invoice totals/numbering, PO receiving → stock, stock-out guard, audit logging, CORS preflight, SPA serving.

## Production checklist

* Set env vars from `backend/.env.example`. `DJANGO_DEBUG=false` turns on HTTPS redirects, secure cookies, HSTS.
* Use PostgreSQL via `DATABASE_URL` (`pip install "psycopg[binary]"`).
* `python manage.py collectstatic`, then serve with a WSGI server (`gunicorn config.wsgi` / `waitress-serve config.wsgi:application` on Windows). WhiteNoise serves static files.
* **Change the `admin` password**. `admin/admin` is for first run only.
