const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../../app');
const User = require('../../models/User');
const SecurityLog = require('../../models/SecurityLog');
const { env } = require('../../config/env');
const { stripXss, createCorsOptions } = require('../../middleware/securityMiddleware');
const { requirePermissions } = require('../../middleware/rbacMiddleware');
const {
  hasValidImageMagicBytes,
  scanBufferForThreats,
} = require('../../middleware/uploadMiddleware');
const { redactSensitiveText } = require('../../middleware/errorMiddleware');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} = require('../../services/tokenService');
const { logSecurityEvent } = require('../../services/securityAuditService');

async function registerUser(emailPrefix = 'sec', role = 'user') {
  const email = `${emailPrefix}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@example.com`;
  const res = await request(app).post('/api/auth/register').send({
    name: 'Security Tester',
    email,
    password: 'Password123!',
    currency: 'USD',
  });

  if (role !== 'user') {
    await User.findByIdAndUpdate(res.body.data.user._id, { role });
    const loginRes = await request(app).post('/api/auth/login').send({
      email,
      password: 'Password123!',
    });
    return {
      email,
      user: loginRes.body.data.user,
      token: loginRes.body.data.token,
      refreshToken: loginRes.body.data.refreshToken,
      emailVerificationToken: res.body.data.emailVerificationToken,
    };
  }

  return {
    email,
    user: res.body.data.user,
    token: res.body.data.token,
    refreshToken: res.body.data.refreshToken,
    emailVerificationToken: res.body.data.emailVerificationToken,
  };
}

describe('Phase 4 Security & Authentication Hardening Tests', () => {
  describe('HTTP Security Headers, Error Redaction & Sanitization', () => {
    it('enforces CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and disables X-Powered-By', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
      expect(res.headers['permissions-policy']).toContain('camera=()');
      expect(res.headers['content-security-policy']).toContain("object-src 'none'");
    });

    it('strips prototype pollution keys, XSS payloads, and redacts sensitive URIs/paths', () => {
      const raw = JSON.parse(
        '{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"x":1},"note":"<script>alert(1)</script>javascript:void(0)"} '
      );
      const cleaned = stripXss(raw);
      expect(Object.prototype.hasOwnProperty.call(cleaned, '__proto__')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(cleaned, 'constructor')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(cleaned, 'prototype')).toBe(false);
      expect(cleaned.note).toBe('void(0)');

      const redacted = redactSensitiveText(
        'Failed connecting mongodb+srv://user:pass@cluster.net/db at C:\\app\\secret.js'
      );
      expect(redacted).not.toContain('pass@cluster');
      expect(redacted).toContain('[REDACTED_URI]');
      expect(redacted).toContain('[INTERNAL_PATH]');
      expect(redactSensitiveText(null)).toBe('An unexpected error occurred');
    });
  });

  describe('Email Verification, Multi-Device Sessions, Token Rotation & Reuse Detection', () => {
    it('verifies email, tracks multi-device sessions, detects refresh token reuse, and revokes all sessions', async () => {
      const { email, token, refreshToken, emailVerificationToken } = await registerUser('sessions');
      expect(emailVerificationToken).toBeDefined();

      // Resend verification on unverified account + verify via POST
      const resendUnverified = await request(app)
        .post('/api/auth/resend-verification')
        .set('Authorization', `Bearer ${token}`);
      expect(resendUnverified.status).toBe(200);
      const latestVerifToken = resendUnverified.body.data.emailVerificationToken;

      const verifyRes = await request(app).get(`/api/auth/verify-email/${latestVerifToken}`);
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.user.isEmailVerified).toBe(true);

      // Resend on already-verified account is safe & missing token rejected
      await request(app)
        .post('/api/auth/resend-verification')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app).post('/api/auth/verify-email').send({}).expect(400);

      // Unknown email login logged safely
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'doesnotexist@example.com', password: 'Password123!' })
        .expect(401);

      // Invalid verification token fails
      await request(app).post('/api/auth/verify-email').send({ token: 'bad-token' }).expect(400);

      // Login from second device creates second session
      const login2 = await request(app)
        .post('/api/auth/login')
        .set('User-Agent', 'Mozilla/5.0 Device-Two')
        .send({ email, password: 'Password123!' });
      expect(login2.status).toBe(200);

      const sessionsRes = await request(app)
        .get('/api/auth/sessions')
        .set('Authorization', `Bearer ${login2.body.data.token}`);
      expect(sessionsRes.status).toBe(200);
      expect(sessionsRes.body.data).toHaveLength(2);
      const firstSessionId = sessionsRes.body.data[0].sessionId;

      // Revoke individual device session + 404 on unknown session
      await request(app)
        .delete(`/api/auth/sessions/${firstSessionId}`)
        .set('Authorization', `Bearer ${login2.body.data.token}`)
        .expect(200);
      await request(app)
        .delete('/api/auth/sessions/non-existent-session')
        .set('Authorization', `Bearer ${login2.body.data.token}`)
        .expect(404);

      // Cookie-based authentication via access cookie
      await request(app)
        .get('/api/auth/me')
        .set('Cookie', login2.headers['set-cookie'])
        .expect(200);

      // Rotate device-2 refresh token once
      const rotated = await request(app)
        .post('/api/auth/refresh-token')
        .send({ refreshToken: login2.body.data.refreshToken });
      expect(rotated.status).toBe(200);

      // Replaying stale refresh token triggers TOKEN_REUSE_DETECTED and revokes all sessions
      await request(app)
        .post('/api/auth/refresh-token')
        .send({ refreshToken: login2.body.data.refreshToken })
        .expect(401);

      const reuseLogs = await SecurityLog.find({ event: 'TOKEN_REUSE_DETECTED' });
      expect(reuseLogs.length).toBeGreaterThanOrEqual(1);

      // Reusing refreshToken from session 1 also fails now
      await request(app).post('/api/auth/refresh-token').send({ refreshToken }).expect(401);

      // Logout all revokes remaining tokens
      await request(app)
        .post('/api/auth/logout-all')
        .set('Authorization', `Bearer ${login2.body.data.token}`)
        .expect(200);
      await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${login2.body.data.token}`)
        .expect(401);
    });
  });

  describe('Password History, Strength, Expiration & Account Lockout', () => {
    it('enforces strong passwords, blocks password reuse, detects expiration, and locks accounts after failed attempts', async () => {
      // Weak password rejected
      await request(app)
        .post('/api/auth/register')
        .send({ name: 'Weak Pass', email: 'weak@example.com', password: 'password123' })
        .expect(400);

      const { email, token, user } = await registerUser('lockout');

      // Blocks reusing current password in change-password
      await request(app)
        .put('/api/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'Password123!', newPassword: 'Password123!' })
        .expect(400);

      // Change password cleanly
      await request(app)
        .put('/api/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'Password123!', newPassword: 'NewPassword123!' })
        .expect(200);

      // Password history blocks reverting to old password
      await request(app)
        .put('/api/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'NewPassword123!', newPassword: 'Password123!' })
        .expect(400);

      // Verify password expiration helper
      const doc = await User.findById(user._id);
      expect(doc.isPasswordExpired()).toBe(false);
      doc.passwordExpiresAt = new Date(Date.now() - 1000);
      expect(doc.isPasswordExpired()).toBe(true);

      // Trigger lockout after 5 consecutive bad attempts
      for (let i = 0; i < 4; i += 1) {
        await request(app)
          .post('/api/auth/login')
          .send({ email, password: 'WrongPassword1!' })
          .expect(401);
      }
      await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'WrongPassword1!' })
        .expect(423);

      // Even correct password is blocked with 423 while locked
      await request(app)
        .post('/api/auth/login')
        .send({ email, password: 'NewPassword123!' })
        .expect(423);

      const lockLogs = await SecurityLog.find({ event: 'ACCOUNT_LOCKED', actorEmail: email });
      expect(lockLogs.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('RBAC Roles, Admin Management, CSRF, Rate Limiting & Malware Upload Blocking', () => {
    it('enforces RBAC roles/permissions and logs admin actions & permission denials', async () => {
      const regular = await registerUser('regular', 'user');
      const manager = await registerUser('manager', 'manager');
      const admin = await registerUser('admin', 'admin');

      // Regular user denied on admin routes
      await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${regular.token}`)
        .expect(403);

      // Manager can list users and view security logs
      const listRes = await request(app)
        .get('/api/admin/users?role=user&isActive=true')
        .set('Authorization', `Bearer ${manager.token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

      const logsRes = await request(app)
        .get(
          `/api/admin/security-logs?event=PERMISSION_DENIED&severity=medium&userId=${regular.user._id}`
        )
        .set('Authorization', `Bearer ${manager.token}`);
      expect(logsRes.status).toBe(200);
      expect(logsRes.body.data.length).toBeGreaterThanOrEqual(1);

      // Manager lacks admin:roles permission to promote users
      await request(app)
        .patch(`/api/admin/users/${regular.user._id}/role`)
        .set('Authorization', `Bearer ${manager.token}`)
        .send({ role: 'manager' })
        .expect(403);

      // Admin promotes user role
      const roleRes = await request(app)
        .patch(`/api/admin/users/${regular.user._id}/role`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ role: 'manager' });
      expect(roleRes.status).toBe(200);
      expect(roleRes.body.data.user.role).toBe('manager');

      // Admin suspends user -> user rejected with 403 -> admin reactivates & unlocks
      await request(app)
        .patch(`/api/admin/users/${regular.user._id}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ isSuspended: true, suspendedReason: 'Suspicious activity' })
        .expect(200);

      await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${regular.token}`)
        .expect(403);

      await request(app)
        .patch(`/api/admin/users/${regular.user._id}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ isSuspended: false, isActive: true, unlockAccount: true })
        .expect(200);

      // 404 checks on unknown user IDs
      const missingId = new mongoose.Types.ObjectId();
      await request(app)
        .patch(`/api/admin/users/${missingId}/status`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ isActive: true })
        .expect(404);
      await request(app)
        .patch(`/api/admin/users/${missingId}/role`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ role: 'user' })
        .expect(404);
    });

    it('supports stateless JWT Bearer auth without CSRF blocking even with stale cookies, enforces rate limiting, and blocks malicious uploads', async () => {
      // Simulate leftover auth cookies on /register -> must succeed without CSRF errors
      const regEmail = `bearer.${Date.now()}@example.com`;
      const regRes = await request(app)
        .post('/api/auth/register')
        .set('Cookie', ['token=stale-jwt-cookie; refreshToken=stale-refresh-cookie'])
        .send({
          name: 'Bearer Flow User',
          email: regEmail,
          password: 'Password123!',
          currency: 'USD',
        });
      expect(regRes.status).toBe(201);
      expect(regRes.body.data.token).toBeDefined();

      // Login -> Receive JWT -> Access protected endpoint -> Logout
      const loginRes = await request(app)
        .post('/api/auth/login')
        .set('Cookie', ['token=stale-jwt-cookie'])
        .send({ email: regEmail, password: 'Password123!' });
      expect(loginRes.status).toBe(200);
      const token = loginRes.body.data.token;

      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(200);
      await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Security Category', type: 'expense' })
        .expect(201);
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401);

      // Re-register fresh user for upload check
      const { token: freshToken } = await registerUser('uploadcheck');

      // Spoofed PNG upload (executable/text content inside .png filename) rejected & deleted
      await request(app)
        .post('/api/users/avatar')
        .set('Authorization', `Bearer ${freshToken}`)
        .attach('avatar', Buffer.from('<script>alert(1)</script>'), {
          filename: 'malicious.png',
          contentType: 'image/png',
        })
        .expect(400);

      // Verify magic-byte & virus scan helpers
      expect(hasValidImageMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
      expect(hasValidImageMagicBytes(Buffer.from('GIF89a'))).toBe(true);
      expect(hasValidImageMagicBytes(Buffer.from('RIFF1234WEBP'))).toBe(true);
      expect(hasValidImageMagicBytes(Buffer.from('MZ90'))).toBe(false);
      const eicar = await scanBufferForThreats(
        Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!')
      );
      expect(eicar.clean).toBe(false);

      // Trigger rate limit cleanly using isolated test bucket
      await request(app)
        .get('/api/health')
        .set('x-test-rate-limit', 'true')
        .set('x-test-rate-limit-max', '1')
        .set('x-test-rate-key', 'isolated-rate-bucket')
        .expect(200);
      await request(app)
        .get('/api/health')
        .set('x-test-rate-limit', 'true')
        .set('x-test-rate-limit-max', '1')
        .set('x-test-rate-key', 'isolated-rate-bucket')
        .expect(429);

      // Token type guardrails & direct audit service log without req
      const accTok = generateAccessToken(new mongoose.Types.ObjectId());
      const refTok = generateRefreshToken(new mongoose.Types.ObjectId());
      expect(() => verifyAccessToken(refTok)).toThrow();
      expect(() => verifyRefreshToken(accTok)).toThrow();
      const wrongTypeAccess = jwt.sign({ id: '1', jti: 'j1', type: 'refresh' }, env.jwtSecret);
      const wrongTypeRefresh = jwt.sign(
        { id: '1', jti: 'j2', type: 'access' },
        env.jwtRefreshSecret
      );
      expect(() => verifyAccessToken(wrongTypeAccess)).toThrow('Invalid token type');
      expect(() => verifyRefreshToken(wrongTypeRefresh)).toThrow('Invalid refresh token type');
      const alertLog = await logSecurityEvent({
        event: 'SECURITY_ALERT',
        severity: 'high',
        details: { source: 'unit-check' },
      });
      expect(alertLog.event).toBe('SECURITY_ALERT');

      // CORS origin allowlist check in production mode
      const origEnv = env.nodeEnv;
      env.nodeEnv = 'production';
      const corsOpts = createCorsOptions();
      corsOpts.origin('https://evil.example.com', (err) => {
        expect(err).toBeInstanceOf(Error);
      });
      corsOpts.origin(undefined, (err, ok) => {
        expect(err).toBeNull();
        expect(ok).toBe(true);
      });
      env.nodeEnv = origEnv;

      // Permission middleware direct check
      const permNext = jest.fn();
      await requirePermissions('admin:roles')(
        { user: { _id: new mongoose.Types.ObjectId(), email: 'u@x.com', role: 'user' } },
        {},
        permNext
      );
      expect(permNext.mock.calls[0][0].statusCode).toBe(403);

      expect(mongoose.connection.readyState).toBe(1);
    });
  });
});
