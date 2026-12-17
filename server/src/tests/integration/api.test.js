const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../app');

async function registerTestUser(overrides = {}) {
  const payload = {
    name: 'Alex Mercer',
    email: `alex.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@example.com`,
    password: 'Password123!',
    currency: 'USD',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return {
    res,
    payload,
    token: res.body.data?.token,
    refreshToken: res.body.data?.refreshToken,
    user: res.body.data?.user,
  };
}

describe('Expense Tracker REST API Integration Tests', () => {
  describe('Health, Metrics, Swagger Docs & 404', () => {
    it('GET /api/health returns healthy status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('healthy');
      expect(res.body.data.database).toBe('connected');
    });

    it('GET /metrics exposes Prometheus metrics', async () => {
      const res = await request(app).get('/metrics');
      expect(res.status).toBe(200);
      expect(res.text).toContain('http_requests_total');
    });

    it('GET /api-docs.json serves OpenAPI 3.0.3 Swagger specification', async () => {
      const res = await request(app).get('/api-docs.json');
      expect(res.status).toBe(200);
      expect(res.body.openapi).toBe('3.0.3');
      expect(res.body.paths['/api/auth/register']).toBeDefined();
    });

    it('returns 404 for unknown routes with standard error format', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
    });
  });

  describe('Authentication Module', () => {
    it('registers, logs in, refreshes tokens, fetches me, resets password, and revokes token on logout', async () => {
      const { res: regRes, payload, token, refreshToken } = await registerTestUser();
      expect(regRes.status).toBe(201);
      expect(token).toBeDefined();
      expect(refreshToken).toBeDefined();
      expect(regRes.body.data.user.password).toBeUndefined();

      const dupRes = await request(app).post('/api/auth/register').send(payload);
      expect(dupRes.status).toBe(409);

      const badReg = await request(app)
        .post('/api/auth/register')
        .send({ name: 'A', email: 'bad', password: '123' });
      expect(badReg.status).toBe(400);

      const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.email).toBe(payload.email.toLowerCase());

      // Refresh token rotation
      const refreshRes = await request(app).post('/api/auth/refresh-token').send({ refreshToken });
      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.token).toBeDefined();

      // Reusing old refresh token fails
      await request(app).post('/api/auth/refresh-token').send({ refreshToken }).expect(401);

      // Missing / invalid refresh token fails
      await request(app).post('/api/auth/refresh-token').send({}).expect(401);
      await request(app).post('/api/auth/refresh-token').send({ refreshToken: 'bad' }).expect(401);

      // Login failure & success
      await request(app)
        .post('/api/auth/login')
        .send({ email: payload.email, password: 'WrongPassword!' })
        .expect(401);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: payload.email, password: payload.password });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.token).toBeDefined();

      // Forgot & reset password
      const forgotRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: payload.email });
      expect(forgotRes.status).toBe(200);
      expect(forgotRes.body.data.resetToken).toBeDefined();

      const unknownForgot = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nobody@example.com' });
      expect(unknownForgot.status).toBe(200);
      expect(unknownForgot.body.data.resetToken).toBeUndefined();

      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: 'invalid-token', password: 'NewPassword123!' })
        .expect(400);

      await request(app)
        .post('/api/auth/reset-password')
        .send({ token: forgotRes.body.data.resetToken, password: 'NewPassword123!' })
        .expect(200);

      // Logout without token + with token revokes access
      await request(app).post('/api/auth/logout').expect(200);
      await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
    });

    it('rejects unauthenticated access to protected routes', async () => {
      await request(app).get('/api/users/profile').expect(401);
    });
  });

  describe('User Profile, Avatar & Account Deletion Module', () => {
    it('reads/updates profile, changes password, uploads avatar, and deletes account', async () => {
      const { token } = await registerTestUser();

      await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const updRes = await request(app)
        .put('/api/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Alex Updated', occupation: 'Cloud Architect', currency: 'EUR' });
      expect(updRes.status).toBe(200);
      expect(updRes.body.data.user.name).toBe('Alex Updated');
      expect(updRes.body.data.user.currency).toBe('EUR');

      await request(app)
        .put('/api/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'WrongPassword', newPassword: 'NewStrongPassword1!' })
        .expect(400);

      await request(app)
        .put('/api/users/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword: 'Password123!', newPassword: 'NewStrongPassword1!' })
        .expect(200);

      const pngBuffer = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
        'hex'
      );
      const avatarRes = await request(app)
        .post('/api/users/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', pngBuffer, { filename: 'avatar.png', contentType: 'image/png' });
      expect(avatarRes.status).toBe(200);
      expect(avatarRes.body.data.avatar).toContain('/uploads/avatars/');

      await request(app)
        .post('/api/users/avatar')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      await request(app)
        .post('/api/users/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('avatar', Buffer.from('hello'), { filename: 'test.txt', contentType: 'text/plain' })
        .expect(400);

      // Account deletion removes user and rejects subsequent token use
      await request(app)
        .delete('/api/users/account')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app)
        .get('/api/users/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });

  describe('Income, Expenses, Budgets, Categories, Notifications & Analytics', () => {
    it('supports full financial lifecycle with budget alerts and analytics', async () => {
      const { token } = await registerTestUser();
      const { token: otherToken } = await registerTestUser();
      const month = new Date().toISOString().slice(0, 7);
      const todayIso = new Date().toISOString();

      // Categories
      const catsRes = await request(app)
        .get('/api/categories')
        .set('Authorization', `Bearer ${token}`);
      expect(catsRes.status).toBe(200);
      expect(catsRes.body.data.length).toBeGreaterThan(5);

      const newCat = await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Side Hustle', type: 'income', color: '#10B981' });
      expect(newCat.status).toBe(201);

      const updCat = await request(app)
        .put(`/api/categories/${newCat.body.data._id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Consulting', color: '#0EA5E9' });
      expect(updCat.status).toBe(200);
      expect(updCat.body.data.name).toBe('Consulting');

      await request(app)
        .post('/api/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Consulting', type: 'income' })
        .expect(409);

      const defaultCat = catsRes.body.data.find((c) => c.isDefault);
      await request(app)
        .delete(`/api/categories/${defaultCat._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      // Income CRUD + single GET
      const incCreate = await request(app)
        .post('/api/income')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Monthly Salary',
          amount: 5000,
          category: 'Salary',
          source: 'Tech Corp',
          date: todayIso,
        });
      expect(incCreate.status).toBe(201);
      const incomeId = incCreate.body.data._id;

      const incOne = await request(app)
        .get(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(incOne.status).toBe(200);
      expect(incOne.body.data.title).toBe('Monthly Salary');

      const incList = await request(app)
        .get(`/api/income?search=Salary&month=${month}&sort=highest`)
        .set('Authorization', `Bearer ${token}`);
      expect(incList.status).toBe(200);
      expect(incList.body.total).toBe(1);
      expect(incList.body.totalAmount).toBe(5000);

      const incUpdate = await request(app)
        .put(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 5500 });
      expect(incUpdate.status).toBe(200);
      expect(incUpdate.body.data.amount).toBe(5500);

      // Budget CRUD + single GET
      const budgetCreate = await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Dining Cap',
          month,
          category: 'Food & Dining',
          limit: 500,
          alertThreshold: 80,
        });
      expect(budgetCreate.status).toBe(201);
      const budgetId = budgetCreate.body.data._id;

      await request(app)
        .get(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app)
        .post('/api/budgets')
        .set('Authorization', `Bearer ${token}`)
        .send({ month, category: 'Food & Dining', limit: 600 })
        .expect(409);

      // Expense CRUD + single GET + budget alerts
      const expCreate = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Team Dinner',
          amount: 450,
          category: 'Food & Dining',
          paymentMethod: 'Card',
          date: todayIso,
        });
      expect(expCreate.status).toBe(201);
      expect(expCreate.body.alerts.length).toBe(1);
      expect(expCreate.body.alerts[0].type).toBe('budget_warning');
      const expenseId = expCreate.body.data._id;

      await request(app)
        .get(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const expUpdate = await request(app)
        .put(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 600 });
      expect(expUpdate.status).toBe(200);
      expect(expUpdate.body.alerts.some((a) => a.type === 'budget_exceeded')).toBe(true);

      const expList = await request(app)
        .get('/api/expenses?search=Dinner&category=Food%20%26%20Dining')
        .set('Authorization', `Bearer ${token}`);
      expect(expList.status).toBe(200);
      expect(expList.body.data[0].amount).toBe(600);

      const budgetList = await request(app)
        .get(`/api/budgets?month=${month}`)
        .set('Authorization', `Bearer ${token}`);
      expect(budgetList.status).toBe(200);
      expect(budgetList.body.data[0].spent).toBe(600);
      expect(budgetList.body.data[0].status).toBe('exceeded');

      const budgetUpdate = await request(app)
        .put(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ limit: 800 });
      expect(budgetUpdate.status).toBe(200);
      expect(budgetUpdate.body.data.remaining).toBe(200);

      // Analytics endpoints
      const dashRes = await request(app)
        .get(`/api/analytics/dashboard?month=${month}`)
        .set('Authorization', `Bearer ${token}`);
      expect(dashRes.status).toBe(200);
      expect(dashRes.body.data.summary.totalIncome).toBe(5500);
      expect(dashRes.body.data.summary.totalExpenses).toBe(600);

      const monthlyRes = await request(app)
        .get('/api/analytics/monthly?months=6')
        .set('Authorization', `Bearer ${token}`);
      expect(monthlyRes.status).toBe(200);
      expect(monthlyRes.body.data).toHaveLength(6);

      const catAnalytics = await request(app)
        .get(`/api/analytics/category?month=${month}`)
        .set('Authorization', `Bearer ${token}`);
      expect(catAnalytics.status).toBe(200);
      expect(catAnalytics.body.data.expenseCategories[0].category).toBe('Food & Dining');

      const iveRes = await request(app)
        .get('/api/analytics/income-vs-expense?months=6')
        .set('Authorization', `Bearer ${token}`);
      expect(iveRes.status).toBe(200);
      expect(iveRes.body.data.totals.totalIncome).toBe(5500);
      expect(iveRes.body.data.totals.totalExpenses).toBe(600);

      const savingsRes = await request(app)
        .get('/api/analytics/savings-trend?months=6')
        .set('Authorization', `Bearer ${token}`);
      expect(savingsRes.status).toBe(200);
      expect(savingsRes.body.data).toHaveLength(6);

      const budgetUsageRes = await request(app)
        .get(`/api/analytics/budget-usage?month=${month}`)
        .set('Authorization', `Bearer ${token}`);
      expect(budgetUsageRes.status).toBe(200);
      expect(budgetUsageRes.body.data.budgets.length).toBeGreaterThanOrEqual(1);

      // Notifications (PUT & PATCH)
      const notifRes = await request(app)
        .get('/api/notifications?unread=true')
        .set('Authorization', `Bearer ${token}`);
      expect(notifRes.status).toBe(200);
      const notifId = notifRes.body.data[0]._id;

      await request(app)
        .put(`/api/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      await request(app)
        .put('/api/notifications/read-all')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Empty analytics & query filter variants
      await request(app)
        .get('/api/analytics/dashboard')
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(200);
      await request(app)
        .get('/api/analytics/monthly')
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(200);
      await request(app)
        .get('/api/analytics/category')
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(200);
      await request(app)
        .get('/api/analytics/income-vs-expense')
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(200);
      await request(app)
        .get('/api/budgets')
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(200);
      await request(app)
        .get('/api/categories?type=expense')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .get('/api/income?sort=oldest')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .get('/api/income?sort=lowest')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .get(`/api/expenses?month=${month}&sort=highest`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .get('/api/expenses?startDate=2020-01-01&endDate=2030-12-31&sort=lowest')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Cross-user 403 checks
      await request(app)
        .get(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .put(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ title: 'Hack' })
        .expect(403);
      await request(app)
        .delete(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .get(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .put(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ title: 'Hack' })
        .expect(403);
      await request(app)
        .delete(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .get(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .put(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ limit: 10 })
        .expect(403);
      await request(app)
        .delete(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .put(`/api/categories/${newCat.body.data._id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ name: 'Hack' })
        .expect(403);
      await request(app)
        .delete(`/api/categories/${newCat.body.data._id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .put(`/api/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);
      await request(app)
        .delete(`/api/notifications/${notifId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      // Missing-resource 404 checks for PUT/DELETE
      const missingId = new mongoose.Types.ObjectId().toString();
      await request(app)
        .put(`/api/income/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'X' })
        .expect(404);
      await request(app)
        .delete(`/api/income/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .put(`/api/expenses/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'X' })
        .expect(404);
      await request(app)
        .delete(`/api/expenses/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .put(`/api/budgets/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ limit: 100 })
        .expect(404);
      await request(app)
        .delete(`/api/budgets/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .delete(`/api/categories/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .put(`/api/notifications/${missingId}/read`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .delete(`/api/notifications/${missingId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      // Cleanup & 404 checks
      await request(app)
        .delete(`/api/notifications/${notifId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .delete(`/api/expenses/${expenseId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .delete(`/api/income/${incomeId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .delete(`/api/budgets/${budgetId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .delete(`/api/categories/${newCat.body.data._id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const fakeId = new mongoose.Types.ObjectId().toString();
      await request(app)
        .get(`/api/income/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .get(`/api/expenses/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .get(`/api/budgets/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
      await request(app)
        .put(`/api/categories/${fakeId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Missing' })
        .expect(404);
      await request(app)
        .delete('/api/expenses/invalid-id')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });
  });

  describe('Goals, Reports, CSV Import/Export, Recurring/LowBalance Alerts & Yearly Analytics', () => {
    it('supports tags, recurring schedules, CSV import/export, alerts scan, goals milestones, yearly analytics, and PDF/CSV reports', async () => {
      const { token } = await registerTestUser({ name: 'Platform Tester' });
      const { token: otherToken } = await registerTestUser({ name: 'Other User' });
      const currentMonth = new Date().toISOString().slice(0, 7);
      const soonDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

      // Create income and expense with tags + recurring schedule
      const incRes = await request(app)
        .post('/api/income')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Salary Payout',
          amount: 1000,
          category: 'Salary',
          tags: ['payroll', 'primary'],
          isRecurring: true,
          recurringFrequency: 'monthly',
          nextRecurringDate: soonDate,
        });
      expect(incRes.status).toBe(201);
      expect(incRes.body.data.tags).toEqual(['payroll', 'primary']);

      const expRes = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Cloud Server',
          amount: 950,
          category: 'Utilities & Bills',
          paymentMethod: 'Card',
          tags: ['infra', 'recurring'],
          isRecurring: true,
          recurringFrequency: 'monthly',
          nextRecurringDate: soonDate,
        });
      expect(expRes.status).toBe(201);

      // Filter by tag & isRecurring
      const tagFilterRes = await request(app)
        .get('/api/expenses?tag=infra&isRecurring=true')
        .set('Authorization', `Bearer ${token}`);
      expect(tagFilterRes.status).toBe(200);
      expect(tagFilterRes.body.data.length).toBe(1);

      // CSV Export + Import (income & expense)
      const expCsvRes = await request(app)
        .get('/api/expenses/export')
        .set('Authorization', `Bearer ${token}`);
      expect(expCsvRes.status).toBe(200);
      expect(expCsvRes.text).toContain('Cloud Server');

      const incCsvRes = await request(app)
        .get('/api/income/export')
        .set('Authorization', `Bearer ${token}`);
      expect(incCsvRes.status).toBe(200);
      expect(incCsvRes.text).toContain('Salary Payout');

      const impIncRes = await request(app)
        .post('/api/income/import')
        .set('Authorization', `Bearer ${token}`)
        .send({ csv: 'Title,Amount,Category,Date,Tags\nBonus,300,Bonus,2026-12-01,reward' });
      expect(impIncRes.status).toBe(201);
      expect(impIncRes.body.data.importedCount).toBe(1);

      const impExpRes = await request(app)
        .post('/api/expenses/import')
        .set('Authorization', `Bearer ${token}`)
        .send({
          csv: 'Title,Amount,Category,Payment Method,Date,Tags\nTeam Lunch,45,Food & Dining,Card,2026-12-02,meal',
        });
      expect(impExpRes.status).toBe(201);
      expect(impExpRes.body.data.importedCount).toBe(1);

      // Invalid CSV rejection
      await request(app)
        .post('/api/expenses/import')
        .set('Authorization', `Bearer ${token}`)
        .send({ csv: 'Title,Amount' })
        .expect(400);

      // Check financial alerts endpoint (recurring_due + low_balance)
      const alertScan = await request(app)
        .post('/api/notifications/check-alerts')
        .set('Authorization', `Bearer ${token}`);
      expect(alertScan.status).toBe(200);

      const notifList = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${token}`);
      expect(notifList.status).toBe(200);
      expect(notifList.body.data.some((n) => n.type === 'recurring_due')).toBe(true);

      // Savings Goals CRUD & Milestones
      const goalCreate = await request(app)
        .post('/api/goals')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Emergency Fund',
          targetAmount: 1000,
          currentAmount: 200,
          targetDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
          category: 'Reserve',
        });
      expect(goalCreate.status).toBe(201);
      const goalId = goalCreate.body.data._id;
      expect(goalCreate.body.data.completionPercentage).toBe(20);

      const goalList = await request(app)
        .get('/api/goals?status=active')
        .set('Authorization', `Bearer ${token}`);
      expect(goalList.status).toBe(200);
      expect(goalList.body.data.length).toBe(1);

      await request(app)
        .get(`/api/goals/${goalId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      // Contribute 400 -> 60% -> 50% milestone alert
      const contrib1 = await request(app)
        .post(`/api/goals/${goalId}/contribute`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 400 });
      expect(contrib1.status).toBe(200);
      expect(contrib1.body.data.completionPercentage).toBe(60);
      expect(contrib1.body.alerts.some((a) => a.type === 'goal_milestone')).toBe(true);

      // Contribute 400 -> 100% -> completed
      const contrib2 = await request(app)
        .post(`/api/goals/${goalId}/contribute`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 400 });
      expect(contrib2.status).toBe(200);
      expect(contrib2.body.data.status).toBe('completed');

      await request(app)
        .put(`/api/goals/${goalId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ notes: 'Funded cleanly' })
        .expect(200);

      // Yearly analytics & Dashboard insights
      const yearlyRes = await request(app)
        .get('/api/analytics/yearly?years=3')
        .set('Authorization', `Bearer ${token}`);
      expect(yearlyRes.status).toBe(200);
      expect(yearlyRes.body.data.length).toBe(3);

      const dashRes = await request(app)
        .get(`/api/analytics/dashboard?month=${currentMonth}`)
        .set('Authorization', `Bearer ${token}`);
      expect(dashRes.status).toBe(200);
      expect(Array.isArray(dashRes.body.data.insights)).toBe(true);
      expect(dashRes.body.data.goalsSummary.completedCount).toBe(1);

      // Reports: JSON Summary, PDF Binary, CSV Stream
      const repJson = await request(app)
        .get(`/api/reports/monthly?month=${currentMonth}`)
        .set('Authorization', `Bearer ${token}`);
      expect(repJson.status).toBe(200);
      expect(repJson.body.data.summary.totalIncome).toBeGreaterThanOrEqual(1000);

      const repPdf = await request(app)
        .get(`/api/reports/monthly/pdf?month=${currentMonth}`)
        .set('Authorization', `Bearer ${token}`);
      expect(repPdf.status).toBe(200);
      expect(repPdf.headers['content-type']).toContain('application/pdf');
      expect(repPdf.body.toString('utf8', 0, 8)).toBe('%PDF-1.4');

      const repCsv = await request(app)
        .get(`/api/reports/monthly/csv?month=${currentMonth}`)
        .set('Authorization', `Bearer ${token}`);
      expect(repCsv.status).toBe(200);
      expect(repCsv.headers['content-type']).toContain('text/csv');

      // Delete goal & 404 verification
      await request(app)
        .delete(`/api/goals/${goalId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app)
        .get(`/api/goals/${goalId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });
  });
});
