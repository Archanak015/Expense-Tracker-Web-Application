const ApiError = require('../../utils/ApiError');
const { env, validateEnv } = require('../../config/env');
const logger = require('../../config/logger');
const { errorHandler } = require('../../middleware/errorMiddleware');
const { stripXss, xssSanitizer } = require('../../middleware/securityMiddleware');
const { buildTransactionFilter, buildSortOption } = require('../../utils/queryBuilder');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeAccessToken,
  setAuthCookies,
  clearAuthCookies,
} = require('../../services/tokenService');
const { getMonthDateRange, toMonthKey, buildMonthKeys } = require('../../helpers/dateHelper');
const { sendSuccess } = require('../../helpers/responseHelper');
const User = require('../../models/User');
const Income = require('../../models/Income');
const Expense = require('../../models/Expense');
const Budget = require('../../models/Budget');
const Category = require('../../models/Category');
const Notification = require('../../models/Notification');

describe('Backend Unit Tests', () => {
  describe('Config Env & Logger', () => {
    it('validates environment variables in non-test modes', () => {
      const origEnv = env.nodeEnv;
      const origMongo = env.mongoUri;
      const origJwt = env.jwtSecret;

      validateEnv();

      env.nodeEnv = 'production';
      env.mongoUri = '';
      env.jwtSecret = '';
      expect(() => validateEnv()).toThrow('Missing required environment variables');

      env.mongoUri = 'mongodb://localhost/test';
      env.jwtSecret = 'secret';
      expect(() => validateEnv()).not.toThrow();

      env.nodeEnv = origEnv;
      env.mongoUri = origMongo;
      env.jwtSecret = origJwt;
    });

    it('formats logs across dev and production modes', () => {
      const origEnv = env.nodeEnv;
      const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      env.nodeEnv = 'development';
      logger.info('dev info', { user: 1 });
      logger.warn('dev warn');
      logger.error('dev err');
      logger.stream.write('GET /api/health 200\n');

      env.nodeEnv = 'production';
      logger.info('prod info');

      expect(logSpy).toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalled();
      expect(errSpy).toHaveBeenCalled();

      env.nodeEnv = origEnv;
      logSpy.mockRestore();
      warnSpy.mockRestore();
      errSpy.mockRestore();
    });
  });

  describe('Model Virtuals & Schema Methods', () => {
    it('evaluates virtual fields and instance methods across all models', () => {
      const user = new User({
        name: 'Alex Rivera',
        email: 'alex@test.com',
        password: 'Password123!',
      });
      expect(user.initials).toBe('AR');
      user.setRefreshToken('raw-refresh');
      expect(user.matchesRefreshToken('raw-refresh')).toBe(true);
      expect(user.matchesRefreshToken('wrong')).toBe(false);

      const income = new Income({
        user: user._id,
        title: 'Salary',
        amount: 5000,
        category: 'Salary',
        date: new Date('2026-06-15T00:00:00.000Z'),
      });
      expect(income.monthKey).toBe('2026-06');
      expect(income.toSummary().title).toBe('Salary');

      const expense = new Expense({
        user: user._id,
        title: 'Lunch',
        amount: 25,
        category: 'Food & Dining',
        date: new Date('2026-06-15T00:00:00.000Z'),
      });
      expect(expense.monthKey).toBe('2026-06');
      expect(expense.toSummary().paymentMethod).toBe('Card');

      const budget = new Budget({
        user: user._id,
        month: '2026-06',
        category: 'Overall',
        limit: 1000,
      });
      expect(budget.isOverall).toBe(true);
      expect(budget.calculateUsage().status).toBe('ok');
      expect(budget.calculateUsage(850).status).toBe('warning');
      expect(budget.calculateUsage(1200).status).toBe('exceeded');

      const category = new Category({ user: user._id, name: 'Food & Dining', type: 'expense' });
      expect(category.slug).toBe('food-dining');
      expect(category.toPublic().slug).toBe('food-dining');
      expect(new Category({ user: user._id, type: 'expense' }).slug).toBe('');

      const notification = new Notification({
        user: user._id,
        title: 'Alert',
        message: 'Budget warning',
        type: 'budget_warning',
      });
      expect(notification.isBudgetAlert).toBe(true);
      expect(new User({ email: 'a@b.com', password: 'Password123!' }).initials).toBe('U');
      expect(
        new User({ name: 'Solo', email: 's@b.com', password: 'Password123!' }).matchesRefreshToken(
          ''
        )
      ).toBe(false);
    });
  });

  describe('Error Middleware', () => {
    function mockRes() {
      const res = {};
      res.status = jest.fn().mockReturnValue(res);
      res.json = jest.fn().mockReturnValue(res);
      return res;
    }

    it('handles CastError, duplicate key 11000, ValidationError, MulterError, and generic 500', () => {
      const req = { originalUrl: '/api/test', method: 'POST' };

      const resCast = mockRes();
      errorHandler({ name: 'CastError', path: 'id' }, req, resCast);
      expect(resCast.status).toHaveBeenCalledWith(400);

      const resDup = mockRes();
      errorHandler({ code: 11000, keyValue: { email: 'a@b.com' } }, req, resDup);
      expect(resDup.status).toHaveBeenCalledWith(409);

      const resVal = mockRes();
      errorHandler(
        { name: 'ValidationError', errors: { amount: { path: 'amount', message: 'Required' } } },
        req,
        resVal
      );
      expect(resVal.status).toHaveBeenCalledWith(400);

      const resMulter = mockRes();
      errorHandler({ name: 'MulterError', message: 'File too large' }, req, resMulter);
      expect(resMulter.status).toHaveBeenCalledWith(400);

      const res500 = mockRes();
      errorHandler(new Error('Unexpected crash'), req, res500);
      expect(res500.status).toHaveBeenCalledWith(500);
    });
  });

  describe('ApiError', () => {
    it('creates an operational error with statusCode and optional errors', () => {
      const err = new ApiError(422, 'Unprocessable', [{ field: 'amount', message: 'Invalid' }]);
      expect(err).toBeInstanceOf(Error);
      expect(err.statusCode).toBe(422);
      expect(err.message).toBe('Unprocessable');
      expect(err.errors).toHaveLength(1);
      expect(err.isOperational).toBe(true);
    });
  });

  describe('XSS Sanitizer', () => {
    it('strips script tags, inline event handlers, and javascript: URIs recursively', () => {
      const dirty = {
        title: '<script>alert(1)</script>Coffee',
        nested: ['<img onerror="alert(1)" src="x">', 'javascript:alert(2)'],
        count: 5,
      };
      const clean = stripXss(dirty);
      expect(clean.title).toBe('Coffee');
      expect(clean.nested[0]).not.toContain('onerror=');
      expect(clean.nested[1]).not.toContain('javascript:');
      expect(clean.count).toBe(5);
    });

    it('sanitizes req.body, req.query, and req.params in middleware', () => {
      const req = {
        body: { name: '<script>x</script>Alice' },
        query: { search: 'javascript:void(0)' },
        params: { id: '123' },
      };
      const next = jest.fn();
      xssSanitizer(req, {}, next);
      expect(req.body.name).toBe('Alice');
      expect(req.query.search).toBe('void(0)');
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('Query Builder', () => {
    it('builds filters for search, category, month, and date ranges', () => {
      const monthFilter = buildTransactionFilter('user1', {
        search: 'lunch',
        category: 'Food & Dining',
        month: '2026-05',
      });
      expect(monthFilter.user).toBe('user1');
      expect(monthFilter.$or).toHaveLength(4);
      expect(monthFilter.category).toBe('Food & Dining');

      const tagAndRecurring = buildTransactionFilter('user1', {
        tag: 'infra',
        isRecurring: 'true',
      });
      expect(tagAndRecurring.tags).toBeDefined();
      expect(tagAndRecurring.isRecurring).toBe(true);

      const nonRecurring = buildTransactionFilter('user1', { isRecurring: 'false' });
      expect(nonRecurring.isRecurring).toBe(false);
      expect(monthFilter.date.$gte).toEqual(new Date('2026-05-01T00:00:00.000Z'));
      expect(monthFilter.date.$lt).toEqual(new Date('2026-06-01T00:00:00.000Z'));

      const rangeFilter = buildTransactionFilter('user1', {
        category: 'All',
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      });
      expect(rangeFilter.category).toBeUndefined();
      expect(rangeFilter.date.$gte).toBeInstanceOf(Date);
      expect(rangeFilter.date.$lte).toBeInstanceOf(Date);
    });

    it('returns correct sort orders', () => {
      expect(buildSortOption('oldest')).toEqual({ date: 1, createdAt: 1 });
      expect(buildSortOption('highest')).toEqual({ amount: -1, date: -1 });
      expect(buildSortOption('lowest')).toEqual({ amount: 1, date: -1 });
      expect(buildSortOption('latest')).toEqual({ date: -1, createdAt: -1 });
    });
  });

  describe('Token Service & Date Helpers', () => {
    it('generates, verifies, and revokes access and refresh tokens', () => {
      const id = '65b1f1e1f1e1f1e1f1e1f1e1';
      const token = generateAccessToken(id);
      const refresh = generateRefreshToken(id);

      expect(verifyAccessToken(token).id).toBe(id);
      expect(verifyRefreshToken(refresh).id).toBe(id);

      revokeAccessToken(token);
      expect(() => verifyAccessToken(token)).toThrow('Token has been revoked');
    });

    it('sets and clears auth cookies', () => {
      const res = { cookie: jest.fn(), clearCookie: jest.fn() };
      setAuthCookies(res, 'access-token', 'refresh-token');
      expect(res.cookie).toHaveBeenCalledTimes(2);
      clearAuthCookies(res);
      expect(res.clearCookie).toHaveBeenCalledTimes(2);
    });

    it('computes UTC month boundaries and month keys accurately', () => {
      const dec = getMonthDateRange('2026-12');
      expect(dec.start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
      expect(dec.end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
      expect(toMonthKey('2026-12-15T00:00:00.000Z')).toBe('2026-12');
      expect(buildMonthKeys()).toHaveLength(6);

      const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
      sendSuccess(res);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(new ApiError(500, 'Err', 'detail').errors).toEqual(['detail']);
      expect(
        new Income({ user: '65b1f1e1f1e1f1e1f1e1f1e1', title: 'T', amount: 1, date: null }).monthKey
      ).toBeNull();
      expect(
        new Expense({ user: '65b1f1e1f1e1f1e1f1e1f1e1', title: 'T', amount: 1, date: null })
          .monthKey
      ).toBeNull();
    });
  });

  describe('Cache, CSV Helper & PDF Builder', () => {
    it('supports TTL expiration, maxEntries eviction, and prefix invalidation', async () => {
      const { TtlCache } = require('../../utils/cacheService');
      const cache = new TtlCache(20, 2);
      cache.set('u1:a', 1);
      cache.set('u1:b', 2);
      expect(cache.get('u1:a')).toBe(1);
      cache.set('u2:c', 3); // evicts oldest
      expect(cache.get('u2:c')).toBe(3);

      cache.set('u3:short', 9, 1);
      await new Promise((r) => setTimeout(r, 15));
      expect(cache.get('u3:short')).toBeNull();

      cache.invalidatePrefix('u2:');
      expect(cache.get('u2:c')).toBeNull();
      cache.clear();
    });

    it('escapes formula injection, quotes, and parses CSV lines & tags safely', () => {
      const {
        escapeCsvCell,
        serializeCsv,
        parseCsvText,
        normalizeTags,
      } = require('../../utils/csvHelper');
      expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
      expect(escapeCsvCell('a,"b"')).toBe('"a,""b"""');
      expect(escapeCsvCell(null)).toBe('');

      const csv = serializeCsv(
        [
          { label: 'Title', key: 'title' },
          { label: 'Amt', value: (r) => r.amt },
        ],
        [{ title: 'Line 1', amt: 10 }]
      );
      expect(csv).toContain('Title,Amt');
      expect(parseCsvText('')).toEqual([]);
      expect(parseCsvText('HeaderOnly')).toEqual([]);
      expect(parseCsvText('Title,Amount\n"Quoted, Item",50')[0].title).toBe('Quoted, Item');
      expect(normalizeTags(['a', 'b', 'a'])).toEqual(['a', 'b']);
      expect(normalizeTags('x; y, z')).toEqual(['x', 'y', 'z']);
      expect(normalizeTags(123)).toEqual([]);
    });

    it('builds valid empty and multi-page PDF reports', () => {
      const { buildMonthlyPdfReport } = require('../../utils/pdfReportBuilder');
      const emptyPdf = buildMonthlyPdfReport({
        month: '2026-12',
        generatedAt: '2026-12-17T00:00:00.000Z',
        userName: '',
        summary: {
          totalIncome: 0,
          totalExpenses: 0,
          netSavings: 0,
          savingsRate: 0,
          currentBalance: 0,
          transactionCount: 0,
        },
        budgets: [],
        topCategories: [],
        goals: [],
        transactions: [],
      }).toString('utf8');
      expect(emptyPdf.startsWith('%PDF-1.4')).toBe(true);

      const bigTransactions = Array.from({ length: 40 }, (_, i) => ({
        date: '2026-12-01',
        type: i % 2 === 0 ? 'expense' : 'income',
        category: 'General',
        title: `Item (No. ${i + 1})`,
        amount: 25,
      }));
      const multiPagePdf = buildMonthlyPdfReport({
        month: '2026-12',
        generatedAt: '2026-12-17T00:00:00.000Z',
        userName: 'Alex Mercer',
        summary: {
          totalIncome: 500,
          totalExpenses: 600,
          netSavings: -100,
          savingsRate: -20,
          currentBalance: -100,
          transactionCount: 30,
        },
        budgets: [
          {
            category: 'General',
            name: 'Cap',
            spent: 600,
            limit: 500,
            usagePercentage: 120,
            status: 'exceeded',
          },
        ],
        topCategories: [{ category: 'General', total: 600, percentage: 100, count: 15 }],
        goals: [
          {
            title: 'Reserve',
            status: 'active',
            currentAmount: 100,
            targetAmount: 1000,
            completionPercentage: 10,
          },
        ],
        transactions: bigTransactions,
      }).toString('utf8');
      expect(multiPagePdf).toContain('/Count 2');
    });
  });
});
