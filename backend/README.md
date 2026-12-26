# REPLIXOR backend — self-hosted authentication foundation

The backend is being built as a portable Node.js API with PostgreSQL. AWS
Amplify has been removed from the architecture.

## Current authentication implementation

- Email/password registration and login endpoints.
- Passwords hashed with Argon2id; plaintext passwords are never stored.
- PostgreSQL-backed server sessions with HttpOnly cookies.
- Session ID regeneration after successful login/registration.
- CSRF token required for state-changing authentication requests.
- Rate limiting on registration and login.
- Exact-origin CORS allowlist and Helmet security headers.
- Atomic first-time company, user and ADMIN membership creation.
- Login response exposes only public user/company/role fields.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | API health |
| GET | /api/auth/csrf | Obtain CSRF token |
| POST | /api/auth/register | Create user, company and ADMIN membership |
| POST | /api/auth/login | Authenticate and create session |
| GET | /api/auth/me | Return current authenticated user |
| POST | /api/auth/logout | Destroy current session |

The browser must send credentials and the CSRF header for POST requests.
Never store session identifiers or passwords in localStorage.

## Local setup

Requirements: Node.js 22+ and PostgreSQL 14+.

1. Create a PostgreSQL database and user.
2. Apply `db/migrations/001_identity.sql`.
3. Copy `.env.example` to `.env` and set a strong random SESSION_SECRET,
   DATABASE_URL and exact FRONTEND_ORIGIN.
4. Install dependencies and start the API:

```sh
npm install
npm start
```

For local frontend development, serve `frontend/` at the origin configured in
`FRONTEND_ORIGIN` and set `window.REPLIXOR_API_BASE` in
`frontend/js/config.js` to the API origin.

## Deployment boundary

The API is not deployed yet. GitHub Pages serves static files only and cannot
host this Node.js process or PostgreSQL. Choose a portable Node.js host and
managed or self-hosted PostgreSQL before enabling real user registration.
Production requires HTTPS, secure database networking, backups, secret
management, monitoring and a reviewed cookie/CORS deployment topology.

If frontend and API use different sites, browser third-party-cookie policies
may block session cookies even with CORS configured. Prefer serving the API
under the same site (for example through a reverse proxy) and validate the
production cookie settings before release.

## Remaining security and product work

- Email verification, password reset and account recovery.
- Multi-company membership selection and invitations.
- Server-enforced company-scoped authorization on every project/investigation API.
- Audit events and security event monitoring.
- Login abuse monitoring, account lockout policy and deployment security review.
- Projects, investigations, evidence and agent task persistence APIs.
- Isolated Linux x86-64 binary execution workers.

Do not commit `.env`, database credentials, session secrets or production data.
