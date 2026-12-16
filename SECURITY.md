# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in Expense Tracker, please **do not** open a public GitHub issue.

Instead:
1. Open a **Private Security Advisory** on GitHub under the **Security** tab, or
2. Email the maintainers with:
   - Description of the vulnerability and potential impact
   - Steps to reproduce or proof-of-concept
   - Affected component (`client`, `server`, `docker`, `kubernetes`, etc.)

We aim to acknowledge reports within **48 hours** and provide a remediation timeline within **5 business days**.

## Security Controls Implemented

- Password hashing via `bcryptjs` (salt rounds: 12)
- JWT authentication with `HttpOnly`, `SameSite` cookies and Bearer token support
- HTTP security headers via `helmet`
- Rate limiting via `express-rate-limit`
- NoSQL injection sanitization (`express-mongo-sanitize`) & XSS input sanitization
- Strict request validation via `express-validator`
- Non-root Docker containers & Kubernetes Secrets separation
