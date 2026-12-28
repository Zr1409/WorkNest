# WorkNest

WorkNest is a freelance job and project marketplace. **Clients** post jobs, **Freelancers** apply, both sides work through a milestone-based project until acceptance and rate each other, and **Admins** run the platform.

> **Status:** works in development and demo environments. It is a university Software Engineering project and is **not production-ready yet** (see [Known limitations](#known-limitations)).

| | |
|---|---|
| REST endpoints | 260 (Spring Boot, under `/api`) |
| Database tables | 60 (MySQL 8, managed by Flyway V1–V3) |
| UI languages | 5 (Vietnamese, English, Korean, Japanese, Simplified Chinese) |
| Automated tests | 201 backend tests (JUnit 5, Mockito, MySQL integration), 12 frontend tests, 39 Flask tests |

---

## Table of contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Repository structure](#repository-structure)
4. [Requirements](#requirements)
5. [Getting started](#getting-started)
6. [Environment variables](#environment-variables)
7. [Database and demo data](#database-and-demo-data)
8. [Running the applications](#running-the-applications)
9. [Testing](#testing)
10. [Building for production](#building-for-production)
11. [Architecture notes](#architecture-notes)
12. [Security notes](#security-notes)
13. [Known limitations](#known-limitations)

---

## Features

| Area | What it does |
|---|---|
| Accounts | Register, login with JWT (access + refresh token, server-side revocation on logout), Google/GitHub OAuth2, email-based MFA, forgot/reset password, failed-login throttling, account banning |
| Jobs | Post jobs (consumes the client's posting package), search and filter, save jobs, apply with screening answers, review applicants, interview appointments, report abusive posts |
| Projects | After an application is accepted, a project workspace with milestones, tasks, deliverable submission and review, pause/resume, deadline extension requests, cancellation, and two-way reviews once completed |
| Profiles | Freelancer profile (skills, education, experience, portfolio, PDF CVs), company profile, freelancer and employer directories |
| Payments | Wallet, top-up through VNPay and MoMo (sandbox), posting packages (Normal, Silver, Gold, Diamond), transaction history |
| Communication | Real-time chat (STOMP over SockJS), video calls, notifications, community feed (posts, likes, comments, follows), FAQ chatbot |
| Administration | Dashboard and revenue statistics, accounts, job posts, categories, skills, schools, degrees, banners, abuse reports, chatbot content |
| Other | Responsive UI, light/dark theme, 5 languages, face verification during browser login through Flask |

## Tech stack

| Part | Technologies |
|---|---|
| Frontend | React 18, TypeScript 5, Vite 5, Tailwind CSS 3, Radix UI / shadcn, Ant Design 5, framer-motion, Axios, STOMP/SockJS, Recharts, lucide-react |
| Backend | Java 21, Spring Boot 4.1, Spring Security (JWT, OAuth2), Spring Data JPA (Hibernate in `validate` mode), MapStruct, Lombok, Flyway, WebSocket/STOMP, springdoc OpenAPI |
| Database | MySQL 8 |
| Face service | Python 3, Flask, OpenCV YuNet and SFace, Cloudinary |
| External services | Cloudinary (images), SMTP (email), VNPay and MoMo (payments), Google/GitHub OAuth |

## Repository structure

```
worknest/
├─ WorkNest_Backend/                Spring Boot REST + WebSocket API
│  ├─ src/main/java/com/backend/
│  │  ├─ controller/                REST controllers (thin, no business logic)
│  │  ├─ service/intf, service/impl business logic, transactions, schedulers
│  │  ├─ repository/                Spring Data JPA repositories (row locks for wallet/package updates)
│  │  ├─ entity/                    JPA entities
│  │  ├─ dto/request, dto/response  API contracts; every response is wrapped in ResponseObject {message, status, data}
│  │  ├─ mapper/                    MapStruct mappers
│  │  └─ config/                    security (JWT, OAuth2, rate limiting, ownership checks), CORS, WebSocket,
│  │                                VNPay/MoMo clients, Flyway, demo-data seeder, admin bootstrap
│  ├─ src/main/resources/
│  │  ├─ application.properties     all settings read from environment variables
│  │  ├─ db/migration/              Flyway migrations V1 (schema), V2 (reference data), V3 (community + payment method)
│  │  ├─ db/demo/demo_data.sql      optional demo dataset, loaded only when WORKNEST_DEMO_DATA=true
│  │  └─ i18n/                      backend messages in 5 languages
│  ├─ src/test/java/com/backend/    unit tests, security tests, MySQL concurrency tests
│  ├─ scripts/e2e_api_smoke.py      end-to-end API smoke test (run only against a throw-away database)
│  ├─ Dockerfile, pom.xml, mvnw     build files
│  └─ .env.example                  list of backend environment variables
├─ WorkNest_Frontend/               React single-page application
│  ├─ src/api/                      API layer (*Service.ts, shared Axios instance in axiosConfig.ts)
│  ├─ src/pages/                    pages by role (admin, client, freelancer, auth, jobs, projects, payment…)
│  ├─ src/components/               shared components, ui/ (shadcn primitives), layout, community, admin
│  ├─ src/contexts/                 auth, language, theme, notification and call providers
│  ├─ src/routes/                   route table, page access rules (access.ts, RouteGate.tsx)
│  ├─ src/locales/                  UI strings in 5 languages (types.ts keeps all languages in sync)
│  ├─ src/lib/, src/hooks/          helpers (auth session, return-to, wallet, face service…) and hooks
│  ├─ public/                       images, icons, sounds, face-detection models
│  ├─ scripts/                      unit tests (ui.test.mjs) and language export script
│  ├─ Dockerfile, nginx.conf, vercel.json   deployment files
│  └─ .env.example                  list of frontend environment variables
├─ Flask/                           face-recognition microservice for browser login
│  ├─ app.py                        /api/register-face, /api/check-face-registered, /api/verify-face
│  ├─ cloudinary_config.py          Cloudinary setup from environment variables
│  ├─ requirements.txt, Procfile, Dockerfile
│  └─ .env.example
└─ README.md
```

## Requirements

| Tool | Version |
|---|---|
| JDK | 21 (set `JAVA_HOME`; the `java` on your `PATH` may be a different version) |
| Maven | not required, the bundled Maven Wrapper (`mvnw` / `mvnw.cmd`) downloads it |
| MySQL | 8.0, port 3306 |
| Node.js | 22.x with npm |
| Python | 3.10–3.12 recommended for local Flask. Use a fresh environment with OpenCV headless. |

## Getting started

```powershell
git clone https://github.com/Zr1409/worknest.git
cd worknest

# Backend dependencies are downloaded by the Maven Wrapper on the first build.
# Frontend dependencies:
cd WorkNest_Frontend
npm ci
```

Create your local environment files from the templates and fill in real values. **Never commit `.env` files.**

```powershell
Copy-Item WorkNest_Backend\.env.example WorkNest_Backend\.env
Copy-Item WorkNest_Frontend\.env.example WorkNest_Frontend\.env
Copy-Item Flask\.env.example Flask\.env      # for local face verification
```

## Environment variables

### Backend (`WorkNest_Backend/.env`)

Every variable is documented in `WorkNest_Backend/.env.example`.

| Group | Variables |
|---|---|
| Server | `SERVER_PORT`, `UI_URL` (frontend URL used in emails and OAuth redirects), `WORKNEST_ALLOWED_ORIGINS` (CORS) |
| Database | `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` |
| Security | `JWT_SECRET_KEY` (random string, at least 64 characters) |
| Email | `SPRING_MAIL_HOST`, `SPRING_MAIL_PORT`, `SPRING_MAIL_PASSWORD`, `SPRING_MAIL_PROPERTIES_*` |
| Files | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `FILE_UPLOAD_DIR`, `PDF_STORAGE_LOCATION`, `PDF_BASE_URL`, multipart size limits |
| Payments | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `MOMO_PARTNER_CODE`, `MOMO_ACCESS_KEY`, `MOMO_SECRET_KEY`, `MOMO_IPN_URL` |
| Data | `WORKNEST_DEMO_DATA=true` loads the demo dataset into an empty database; `WORKNEST_BOOTSTRAP_ADMIN_EMAIL` / `WORKNEST_BOOTSTRAP_ADMIN_PASSWORD` create the first admin |

### Frontend (`WorkNest_Frontend/.env`)

Only `VITE_*` variables are bundled into the browser code, so never put secrets in them.

| Variable | Meaning |
|---|---|
| `VITE_API_ORIGIN` | Backend origin, e.g. `http://localhost:8080` |
| `VITE_FACE_API_ORIGIN` | Flask face service origin (optional) |

The `GOOGLE_*` variables in `.env.example` are used only by the `npm run lang` translation script and are never imported by the application.

### Flask (`Flask/.env`)

`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Optional settings include `PORT` (default 5000), `FLASK_DEBUG=1` for local development and `WORKNEST_FACE_ANTISPOOF=1` for camera evaluation.

## Database and demo data

1. Create an empty MySQL database (for example `job_e_commerce_platform`) and point `SPRING_DATASOURCE_URL` to it.
2. On startup, Flyway applies the migrations automatically:
   - **V1** creates the schema,
   - **V2** loads reference data (categories, skills, schools, degrees, posting packages, chatbot intents, translations),
   - **V3** adds the community feed tables and the payment-method column.
3. Set `WORKNEST_DEMO_DATA=true` to load `db/demo/demo_data.sql` when the `account` table is empty. All demo dates are shifted relative to the load time, so jobs, packages and projects always look "in progress". All demo accounts use the password `123456`. Never enable this in production.
4. Never edit a migration that has already run; schema changes go into a new `V<n>__description.sql` file. Hibernate only validates the schema.

## Running the applications

### Backend

```powershell
cd WorkNest_Backend
.\mvnw.cmd -DskipTests package
& "$env:JAVA_HOME\bin\java" -jar target\backend-0.0.1-SNAPSHOT.jar --server.address=127.0.0.1
```

The API is served at `http://localhost:8080/api`. In development, Swagger UI is available at `/swagger-ui.html`; disable it in production with `SPRINGDOC_API_DOCS_ENABLED=false` and `SPRINGDOC_SWAGGER_UI_ENABLED=false`.

### Frontend

```powershell
cd WorkNest_Frontend
npm run dev
```

Open `http://localhost:5173`. Configure the face service below before signing in.

### Face service for browser login

For local development, set the Cloudinary credentials in `Flask/.env` and install the Python dependencies once from the repository root.

```powershell
cd Flask
python -m venv .venv; .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m unittest -v test_face_login
```

With the default settings, `npm run dev` starts Flask on `127.0.0.1:5000` if needed. It prefers the Python interpreter in `Flask/.venv`. To run Flask separately, use `python -m flask --app app run --host=127.0.0.1 --port=5000` in `Flask/`. Set `VITE_FACE_API_ORIGIN` to use a different service. Production builds require a separately hosted service.

Keep the ONNX files and licenses in `Flask/models`. New enrollments save nine authenticated images in the Cloudinary Media Library under `worknest_face_auth/<email>` and a separate authenticated SFace template. Verification uses the template and does not retain login frames. The service can still read the previous nine-image sets. See the [face service guide](Flask/README.md) for migration limits, camera tests and security gaps before deployment.

Allow camera access in the browser. Users without a saved face enroll with three photos per direction, stored in Cloudinary. Returning users verify their face. The browser only saves the session after success. If the service is unavailable, retry or sign out. Reloading during this step requires signing in again.

## Testing

### Backend

```powershell
cd WorkNest_Backend
.\mvnw.cmd test            # 201 tests in 30 classes
.\mvnw.cmd clean test      # use this if you see unexpected compile errors (stale target/ from an IDE build)
```

- The suite needs MySQL with the credentials from `.env`.
- `ConcurrencyIntegrationTest` creates a temporary schema `worknest_it`, runs concurrent wallet top-ups (VNPay/MoMo IPN), package purchases and job postings against real MySQL row locks, then drops the schema.
- `scripts/e2e_api_smoke.py` exercises the API end to end (authentication, cross-role authorization, community posts, reviews, VNPay/MoMo top-ups, rate limits, session revocation). It writes to wallets and tries wrong passwords, so run it **only** against a backend connected to a throw-away database.

### Frontend

```powershell
cd WorkNest_Frontend
npm test                                  # unit tests with node:test
npx tsc --noEmit -p tsconfig.app.json     # type check
npm run lint
npm run build                             # type check + production bundle
```

## Building for production

```powershell
cd WorkNest_Frontend
$env:VITE_API_ORIGIN="https://api.example.com"; npm run build
```

`npm run build` type-checks the code and writes the bundle to `dist/`. Pages are lazy-loaded and large libraries are split into separate vendor chunks.

Deployment files:

- `WorkNest_Frontend/Dockerfile` + `nginx.conf` (static hosting with SPA fallback), `vercel.json`
- `WorkNest_Backend/Dockerfile`
- `Flask/Dockerfile`, `Flask/Procfile`

## Architecture notes

- **Layers:** controller → service (interface + implementation) → repository → entity. Controllers only map requests; business rules and transactions live in services.
- **API contract:** every endpoint returns `ResponseObject {message, status, data}`. Errors are thrown as typed exceptions with i18n message keys and translated into the caller's language.
- **Authorization:** URL rules in `SecurityConfig`, plus `OwnershipGuard` for any request that references a resource id, so users can only touch their own data. Admins bypass ownership checks. Frontend route guards exist only for user experience.
- **Payments:** the wallet is credited only after the VNPay/MoMo signature is valid and the amount matches the transaction stored by the server. Wallet, payment and package rows are read with pessimistic locks inside a transaction, every balance change writes a `transactions` row, and duplicate or concurrent callbacks are idempotent.
- **Real time:** STOMP over SockJS (`/ws`) for chat, notifications and call signalling.
- **Schedulers:** close expired job posts, expire paid posting packages (and assign the free package), expire projects that never started, reconcile pending MoMo/VNPay payments.

## Security notes

- No secrets are stored in the source code; everything comes from environment variables.
- Passwords are hashed with BCrypt; JWTs can be revoked server-side (logout, password change, ban).
- Login, OTP and payment endpoints are rate limited.
- Uploaded CVs and images are validated by type, size and path.
- The browser requires face verification or enrollment. Spring Boot still issues tokens before this step and does not enforce it on API requests.

## Known limitations

- **Single instance only:** the STOMP simple broker, unlocked `@Scheduled` jobs and some in-memory state (MFA, OAuth, login throttling, OTP) mean the backend must run as one instance.
- Some money columns still use `Double` in entities; chat history is not paginated; `open-in-view` is still enabled.
- Real VNPay/MoMo sandbox flows, real OAuth/SMTP/Cloudinary and load testing have not been verified in an automated way.
- The frontend has unit tests but no automated end-to-end UI tests.

---

Company names and logos that appear in the demo data (for example IBM or NVIDIA) are used for illustration only and are not affiliated with WorkNest.
