# Security Policy & Enterprise Security Architecture

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.x.x   | Supported |

## Reporting a Vulnerability

If you discover a security vulnerability in Expense Tracker, please **do not** open a public GitHub issue.

1. Open a **Private Security Advisory** on GitHub under the **Security** tab, or
2. Contact the maintainers with a vulnerability description, reproduction steps, and affected component (`client`, `server`, `docker`, `kubernetes`, `nginx`).

Acknowledgement SLA: **48 hours** | Remediation target for critical/high issues: **5 business days**.

---

## Security Architecture

Expense Tracker implements defense-in-depth across client, API gateway, application middleware, and database layers:

- **Client Layer (React + Axios)**: Role-aware route guards (`ProtectedRoute` with `allowedRoles`), automatic `X-CSRF-Token` propagation from `XSRF-TOKEN` cookie, automatic queued access-token refresh on `401`, and complete token/session scrubbing on logout or revocation.
- **Edge & Reverse Proxy (NGINX)**: Strict HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`), TLS termination readiness, and forwarded client IP headers with `trust proxy`.
- **API & Auth Middleware (Express)**: Helmet CSP/HSTS, strict CORS origin allowlist, tiered IP rate limiting (`apiLimiter`, `authLimiter`), double-submit CSRF verification, recursive XSS & prototype-pollution stripping (`__proto__`, `constructor`, `prototype`), NoSQL operator sanitization (`express-mongo-sanitize`), `express-validator` schemas, RBAC roles/permissions (`user`, `manager`, `admin`), and non-leaking centralized error redaction.
- **Database Layer (MongoDB Atlas)**: bcrypt (12 salt rounds), SHA-256 hashed refresh/reset/email verification tokens, bounded multi-device sessions (`<= 5`), password history reuse prevention, failed-login account lockout (`423 Locked`), least-privilege Atlas DB roles, and 180-day TTL security audit logs (`SecurityLog`).

---

## Authentication & Refresh Token Rotation Flow

```
Client                          API Server (/api/auth)                 MongoDB (User & SecurityLog)
  │                                       │                                       │
  │── POST /login ───────────────────────>│                                       │
  │                                       │── check lockUntil / isActive / pwd ──>│
  │                                       │<─ reset failures + addSession(sid) ───│
  │<─ 200 AccessJWT + RefreshJWT ─────────│                                       │
  │   (HttpOnly cookies + XSRF-TOKEN)     │── log AUTH_LOGIN_SUCCESS ────────────>│
  │                                       │                                       │
  │── POST /refresh-token ───────────────>│                                       │
  │                                       │── verify refresh JWT & sid hash ─────>│
  │                                       │   [IF REUSED/MISMATCH]                │
  │                                       │── revokeAllSessions() + CRITICAL LOG ─>│
  │<─ 401 Revoked ────────────────────────│                                       │
  │                                       │   [IF VALID]                          │
  │<─ 200 Rotated AccessJWT + RefreshJWT ─│── rotateSession(newHash) ────────────>│
  │                                       │                                       │
  │── POST /logout or /logout-all ───────>│── revokeAccessToken(jti) + clear sid ─>│
```

---

## OWASP Top 10 Mitigation Matrix

| OWASP Category | Mitigation Implemented |
|---|---|
| **A01 Broken Access Control** | JWT `protect` middleware, resource ownership checks (`authorizeOwnership`), RBAC roles/permissions (`requireRoles`, `requirePermissions`), CSRF double-submit & origin check |
| **A02 Cryptographic Failures** | `bcryptjs` (cost 12), SHA-256 hashed reset/refresh/verification tokens at rest, `HttpOnly`/`Secure`/`SameSite` cookies, TLS/HSTS headers |
| **A03 Injection** | `express-mongo-sanitize`, recursive XSS & prototype pollution stripping, strict Mongoose schemas & `express-validator` rules |
| **A04 Insecure Design** | Refresh token rotation with reuse detection, password history blocking last 5 passwords, 90-day expiration tracking, account lockout after failed attempts |
| **A05 Security Misconfiguration** | `x-powered-by` disabled, Helmet CSP & `X-Frame-Options: DENY`, non-root Docker runtime, `.env` secret isolation |
| **A06 Vulnerable Components** | Weekly automated `.github/dependabot.yml` updates (npm, Docker, GitHub Actions) + CI `npm audit` gate |
| **A07 Auth & Session Failures** | Multi-device session inventory & single/global revocation (`logout-all`), immediate access-token `jti` blacklist, lockout (`423`) |
| **A08 Integrity Failures** | Magic-byte file signature verification + upload virus scan hook (`verifyUploadedImage`) rejecting disguised executables |
| **A09 Logging & Monitoring** | Persisted `SecurityLog` audit trail for failed logins, lockouts, token reuse, permission denials, password resets, and admin actions |
| **A10 SSRF** | Strict CORS/Origin allowlisting, no unvalidated user-supplied server-side URL fetching |

---

## Threat Model Summary

1. **Credential Stuffing / Brute Force** -> Mitigated by `authLimiter`, progressive `failedLoginAttempts`, temporary account lockout (`423`), and audit alerting.
2. **Stolen Refresh Token Replay** -> Mitigated by one-time token rotation per `sessionId`; replay of a previously rotated token triggers `TOKEN_REUSE_DETECTED` and revokes all user sessions.
3. **Malicious Avatar Upload** -> Mitigated by MIME + extension allowlist, 2 MB cap, magic-byte inspection (`PNG/JPEG/GIF/WEBP`), and virus/script scan hook (`scanBufferForThreats`).
4. **Cross-Site Request Forgery & XSS** -> Mitigated by HttpOnly JWT cookies, `XSRF-TOKEN` double-submit validation, strict CSP (`object-src 'none'`, `frame-ancestors 'none'`), and payload sanitization.

---

## Production Deployment Security Checklist

- [ ] Generate unique 64-char random values for `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `ENCRYPTION_KEY`.
- [ ] Enforce TLS 1.2+ at NGINX / Ingress / Load Balancer and set `NODE_ENV=production`, `COOKIE_SECURE=true`, `CSRF_ENABLED=true`.
- [ ] Set `REQUIRE_EMAIL_VERIFICATION=true` and configure production SMTP credentials.
- [ ] Restrict `CLIENT_URL` to exact production HTTPS origin(s) and Atlas IP Access List to VPC/NAT egress CIDRs.
- [ ] Verify non-root containers (`Dockerfile`), Kubernetes `Secret` encryption at rest, and run `npm audit`.
