# MedVerify

MedVerify is a web application for looking up medicine records by NAFDAC
registration number or drug name, submitting suspected counterfeit reports,
and finding nearby pharmacies that list a medicine in stock. Pharmacy users
can manage inventory and reservation requests; administrators can review
pharmacy onboarding and manage medicine records and reports.

> **Important:** A registry match is not a guarantee that a physical medicine
> pack is authentic, safe, or suitable for a patient. Check the packaging,
> batch number, expiry date, and security seals, and consult a licensed
> pharmacist if uncertain. Use authoritative, current medicine data.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Project structure](#project-structure)
- [Requirements](#requirements)
- [Local setup](#local-setup)
- [Configuration](#configuration)
- [User roles and main routes](#user-roles-and-main-routes)
- [API overview](#api-overview)
- [Medicine data](#medicine-data)
- [Maintenance](#maintenance)
- [Tests and frontend checks](#tests-and-frontend-checks)
- [Deployment checklist](#deployment-checklist)
- [Known limitations](#known-limitations)

## Features

- Search the medicine catalog by NAFDAC registration number, brand name, or
  generic name.
- Verify a registration number against the catalog and display active,
  recalled/flagged, expired, or unrecognized results.
- Scan a medicine-pack image in the browser to try to read a NAFDAC number
  using Tesseract.js OCR.
- Submit suspected counterfeit reports for administrator follow-up.
- Register and sign in with email verification and JWT-based authentication.
- Onboard pharmacies with license and location details.
- Let approved pharmacies maintain stock and handle reservation requests.
- Search listed stock near coordinates and show it on a Google map.
- Support Paystack pharmacy subscriptions and webhook-based payment updates.
- Provide role-specific pharmacy and administrator pages.

## Technology

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, Tailwind
  CSS, and Axios.
- **Backend:** Python, Django, Django REST Framework, and SimpleJWT.
- **Database:** MySQL for local development or PostgreSQL via `DATABASE_URL`
  for Render. The test settings use an in-memory SQLite database.
- **External services:** Paystack for subscriptions; Google Maps JavaScript
  and Geocoding APIs for map/address features; SMTP for verification email.

## Project structure

```text
medverify/
├── backend/
│   ├── config/       # Django settings and URL routing
│   ├── drugs/        # Medicine records and counterfeit reports
│   ├── pharmacies/  # Pharmacy profiles, inventory, and reservations
│   ├── payments/    # Paystack subscription payments and webhooks
│   ├── users/       # Accounts, email verification, and permissions
│   ├── manage.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/      # API client and token refresh
    │   ├── context/  # Authentication state
    │   ├── pages/    # Application screens
    │   └── components/
    └── package.json
```

## Requirements

Install the following before running locally:

- Python version compatible with the Django version pinned in
  `backend/requirements.txt`.
- Node.js and npm compatible with the Vite version in
  `frontend/package.json`.
- MySQL 8 or a compatible MySQL server for the application database.
- Optional: Google Maps API key, Paystack account credentials, and SMTP
  credentials for the related features.

## Local setup

Run the backend and frontend in separate PowerShell terminals. Commands below
assume your terminal starts in the project directory.

### 1. Configure and start MySQL

Create a database, for example:

```sql
CREATE DATABASE medverify_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Create a MySQL user with access to this database, or use an existing local
development user. Put the database connection details in `backend/.env` as
described in [Configuration](#configuration).

### 2. Install and start the backend

```powershell
cd .\backend
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install mysqlclient
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend/.env` with the MySQL credentials. Then run:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The local API is served at `http://127.0.0.1:8000`. The Django admin is at
`http://127.0.0.1:8000/admin/`.

If PowerShell prevents virtual environment activation, use the interpreter
directly instead:

```powershell
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m pip install mysqlclient
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py runserver
```

### 3. Install and start the frontend

In a second terminal, from the project directory:

```powershell
cd .\frontend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

### 4. Add medicine records

The verification feature checks records stored in the application's database.
It does not automatically connect to or synchronize with an external
regulatory registry. Add records using the Django admin or the administrator
CSV import. See [Medicine data](#medicine-data).

## Configuration

The example files document the supported environment variables:

- `backend/.env.example`
- `frontend/.env.example`

Copy each example to a local `.env` in the same directory, then set the values
needed for your environment. `.env` files are ignored by Git; do not commit
secrets.

### Backend

At minimum, configure:

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY` | Django signing key. Use a private, randomly generated value. |
| `DEBUG` | Django debug mode; keep enabled only for local development. |
| `ALLOWED_HOSTS` | Comma-separated backend hostnames Django should accept. |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins allowed to call the API. |
| `DB_ENGINE` | Present in the example file; the current settings use MySQL. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL database credentials. |
| `DB_HOST`, `DB_PORT` | MySQL server address and port. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP settings for account verification email. |
| `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY` | Paystack integration credentials. Keep the secret key backend-only. |
| `PAYSTACK_PLAN_CODE`, `PAYSTACK_SUBSCRIPTION_AMOUNT_NAIRA` | Paystack subscription plan details. The configured amount must match the plan. |
| `GOOGLE_MAPS_API_KEY` | Backend setting for Google Maps-related configuration. |

### Frontend

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL, normally ending in `/api/v1`; local default is `http://127.0.0.1:8000/api/v1`. |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser key for the Google Maps and Geocoding features. Restrict this key to the deployed site and only the required APIs. |

Anything prefixed with `VITE_` is included in the browser bundle and must not
contain a secret.

## User roles and main routes

| Role | Main capabilities |
| --- | --- |
| Patient | Register, verify email, sign in, look up medicines, report a suspected counterfeit, search nearby listed stock, and request a reservation. |
| Pharmacy | Submit pharmacy onboarding details; after approval, manage inventory and reservation requests and use subscription features. |
| Admin | Manage medicine statuses and imports, review counterfeit reports, and review pharmacy onboarding. |

The frontend routes are:

| Path | Page |
| --- | --- |
| `/` | Home |
| `/register` | Account registration |
| `/verify-email` | Email verification |
| `/login` | Sign in |
| `/verify` | Medicine lookup and reporting |
| `/stock` | Nearby pharmacy stock search |
| `/pharmacy/register` | Pharmacy onboarding |
| `/pharmacy` | Pharmacy workspace |
| `/admin` | Admin dashboard |

Some pages require authentication and/or a matching account role.

## API overview

All API paths are under `/api/v1/`. Authentication uses JWT bearer tokens.

| Prefix | Purpose |
| --- | --- |
| `/auth/` | Registration, email verification, login, token refresh, and current-user information. |
| `/drugs/` | Medicine verification, counterfeit reports, and administrator medicine/report operations. |
| `/pharmacies/` | Pharmacy onboarding and approval, nearby stock, inventory, and reservations. |
| `/payments/` | Subscription initialization and Paystack webhook. |

Notable endpoint paths include:

- `POST /api/v1/auth/register/`
- `POST /api/v1/auth/verify-email/`
- `POST /api/v1/auth/login/`
- `POST /api/v1/auth/refresh/`
- `GET /api/v1/auth/me/`
- `GET /api/v1/drugs/verify/?q=<NAFDAC-number-or-name>`
- `POST /api/v1/drugs/report-counterfeit/`
- `GET /api/v1/pharmacies/nearby/?drug_id=<id>&lat=<latitude>&lng=<longitude>&radius=<km>`
- `POST /api/v1/pharmacies/reservations/`
- `POST /api/v1/payments/initialize/`
- `POST /api/v1/payments/webhook/`

Role-restricted administrator and pharmacy actions are implemented under the
same prefixes. See the URL configuration in `backend/config/urls.py` and each
app's `urls.py` for the complete route list.

## Medicine data

Each medicine record includes a NAFDAC registration number, brand and generic
names, dosage form, strength, manufacturer/importer, prescription-only flag,
status, and optional recall reason. Status values are `ACTIVE`, `RECALLED`, and
`EXPIRED`.

Administrators can upload a CSV through the admin interface. The management
command also imports or updates records from a CSV file:

```powershell
cd .\backend
python manage.py seed_drugs "C:\path\to\medicine-data.csv"
```

Required CSV headers: `nafdac_reg_no` and `brand_name`. Optional headers:
`generic_name`, `dosage_form`, `strength`, `manufacturer`, `importer`,
`is_rx_only`, `status`, and `recall_reason`. Accepted true values for
`is_rx_only` include `1`, `true`, `yes`, and `rx`. Duplicate registration
numbers are updated. Validate data and its source before importing; the
application's result is only as reliable as its catalog.

## Maintenance

Overdue reservations and expired subscriptions are processed by Django
management commands:

```powershell
cd .\backend
python manage.py expire_reservations
python manage.py expire_subscriptions
```

For local Windows use, `backend/run_daily_maintenance.ps1` runs both commands.
Schedule it daily with Windows Task Scheduler if needed. On a Linux or cloud
host, schedule the two Python management commands using that host's scheduler.

## Tests and frontend checks

Backend tests use the in-memory SQLite test settings:

```powershell
cd .\backend
$env:DJANGO_SETTINGS_MODULE = "config.test_settings"
python manage.py test
Remove-Item Env:\DJANGO_SETTINGS_MODULE
```

Frontend production build and lint:

```powershell
cd .\frontend
npm run build
npm run lint
```

## Deployment checklist

The frontend and backend are separate applications and both must be deployed
for the full product to work.

### Example: Render backend with Netlify frontend

For a Render deployment, create a PostgreSQL database and a Django web service
from the GitHub repository. Keep both services in the same region. Set the web
service root directory to `backend` and configure:

| Setting | Value |
| --- | --- |
| Build command | `pip install -r requirements.txt && python manage.py collectstatic --no-input && python manage.py migrate` |
| Start command | `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT` |

Add these environment variables to the web service:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The database's **Internal Database URL** from Render. |
| `SECRET_KEY` | Generate a new private Django secret; do not reuse the development key. |
| `DEBUG` | `False` |
| `ALLOWED_HOSTS` | The Render backend hostname only, without `https://` (for example `medverify-api.onrender.com`). |
| `CORS_ALLOWED_ORIGINS` | The Netlify production site origin, including `https://` and no trailing slash. |

After Render deploys, set Netlify's `VITE_API_URL` to
`https://<backend-host>/api/v1` and redeploy the frontend. Do not put database
credentials or the Django secret in Netlify.

- Use a production-grade Django application server and a durable database. Do
  not use Django's development server in production.
- Set production environment variables privately: `DEBUG=False`, a unique
  strong `SECRET_KEY`, the backend's `ALLOWED_HOSTS`, database credentials,
  and `CORS_ALLOWED_ORIGINS` containing only the deployed frontend origin.
- Set frontend `VITE_API_URL` to the public HTTPS API base URL. Build the
  frontend with production values; Vite variables are embedded at build time.
- Serve both frontend and API over HTTPS. Configure static files and database
  backups for the selected hosting platform.
- Configure SMTP if users need to verify their email. Configure Paystack
  credentials and the plan code, then set the Paystack webhook URL to
  `https://<backend-host>/api/v1/payments/webhook/`.
- Configure and restrict the Google Maps browser key. Do not expose Paystack
  secret credentials in the frontend.
- Schedule reservation and subscription expiry commands daily.
- Test registration, email verification, medicine lookups, pharmacy approval,
  reservations, and payment webhooks in a staging environment before a public
  launch.
- Review privacy, security, availability, and regulatory requirements before
  using the app with real users or presenting it as an authoritative medicine
  safety service.

## Known limitations

- Verification searches the application's own catalog; it is not a live lookup
  against NAFDAC systems.
- OCR attempts to read a registration-number pattern from an uploaded image;
  poor image quality, packaging variation, or OCR error can prevent detection
  or produce an incorrect reading. Confirm the number manually.
- Nearby stock reflects pharmacy-entered inventory and may be stale. The API
  flags stock records that have not been updated recently, but users should
  confirm availability with the pharmacy before travelling.
- Maps, email, and payment capabilities require valid third-party credentials
  and configuration.
- A reservation request is not a confirmed purchase. Follow up with the
  pharmacy and observe any prescription requirements.
