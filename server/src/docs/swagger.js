const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Expense Tracker REST API',
    version: '1.0.0',
    description:
      'Production-grade REST API for managing personal income, expenses, budgets, categories, notifications, and financial analytics.',
    contact: {
      name: 'Expense Tracker Engineering',
    },
    license: {
      name: 'MIT',
    },
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ApiSuccess: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { type: 'object' },
        },
      },
      ApiError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'amount' },
                message: { type: 'string', example: 'Amount must be greater than 0' },
              },
            },
          },
        },
      },
      RegisterInput: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', example: 'Alex Rivera' },
          email: { type: 'string', format: 'email', example: 'alex@company.com' },
          password: { type: 'string', minLength: 8, example: 'Password123!' },
          currency: {
            type: 'string',
            enum: ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'],
            example: 'USD',
          },
        },
      },
      LoginInput: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'alex@company.com' },
          password: { type: 'string', example: 'Password123!' },
        },
      },
      IncomeInput: {
        type: 'object',
        required: ['title', 'amount', 'category'],
        properties: {
          title: { type: 'string', example: 'Monthly Salary' },
          amount: { type: 'number', example: 5500 },
          category: { type: 'string', example: 'Salary' },
          source: { type: 'string', example: 'Acme Corp' },
          date: { type: 'string', format: 'date-time', example: '2026-12-01T00:00:00.000Z' },
          notes: { type: 'string', example: 'December payroll' },
          isRecurring: { type: 'boolean', example: true },
        },
      },
      ExpenseInput: {
        type: 'object',
        required: ['title', 'amount', 'category'],
        properties: {
          title: { type: 'string', example: 'Grocery Shopping' },
          amount: { type: 'number', example: 125.5 },
          category: { type: 'string', example: 'Food & Dining' },
          paymentMethod: {
            type: 'string',
            enum: ['Card', 'Cash', 'Bank Transfer', 'UPI', 'Wallet', 'Other'],
            example: 'Card',
          },
          date: { type: 'string', format: 'date-time', example: '2026-12-05T00:00:00.000Z' },
          notes: { type: 'string', example: 'Weekly groceries' },
          isRecurring: { type: 'boolean', example: false },
        },
      },
      BudgetInput: {
        type: 'object',
        required: ['month', 'limit'],
        properties: {
          name: { type: 'string', example: 'Food Budget' },
          month: { type: 'string', example: '2026-12' },
          category: { type: 'string', example: 'Food & Dining' },
          limit: { type: 'number', example: 600 },
          alertThreshold: { type: 'number', example: 80 },
        },
      },
      CategoryInput: {
        type: 'object',
        required: ['name', 'type'],
        properties: {
          name: { type: 'string', example: 'Subscriptions' },
          type: { type: 'string', enum: ['income', 'expense'], example: 'expense' },
          icon: { type: 'string', example: 'tag' },
          color: { type: 'string', example: '#6366F1' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'API health check',
        responses: {
          200: { description: 'Service is healthy' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RegisterInput' } },
          },
        },
        responses: {
          201: { description: 'User registered with JWT & refresh token' },
          400: { description: 'Validation error' },
          409: { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate user and issue JWT + refresh token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginInput' } } },
        },
        responses: {
          200: { description: 'Login successful' },
          401: { description: 'Invalid email or password' },
        },
      },
    },
    '/api/auth/refresh-token': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate refresh token and issue new access token',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Token refreshed' },
          401: { description: 'Invalid or expired refresh token' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Revoke active access token and clear auth cookies',
        responses: { 200: { description: 'Logged out successfully' } },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Generate a password reset token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email'],
                properties: { email: { type: 'string', format: 'email' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Password reset instructions generated' } },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset password using valid reset token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['token', 'password'],
                properties: {
                  token: { type: 'string' },
                  password: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password reset successful' },
          400: { description: 'Invalid or expired reset token' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Authenticated user retrieved' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/users/profile': {
      get: {
        tags: ['Users'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Profile retrieved' },
          401: { description: 'Unauthorized' },
        },
      },
      put: {
        tags: ['Users'],
        summary: 'Update user profile details',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  phone: { type: 'string' },
                  occupation: { type: 'string' },
                  currency: { type: 'string' },
                  monthlySavingsGoal: { type: 'number' },
                  notificationsEnabled: { type: 'boolean' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Profile updated' } },
      },
    },
    '/api/users/change-password': {
      put: {
        tags: ['Users'],
        summary: 'Change current user password',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['currentPassword', 'newPassword'],
                properties: {
                  currentPassword: { type: 'string' },
                  newPassword: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Password changed' },
          400: { description: 'Incorrect current password' },
        },
      },
    },
    '/api/users/account': {
      delete: {
        tags: ['Users'],
        summary: 'Delete user account and all associated financial data',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Account deleted' } },
      },
    },
    '/api/income': {
      get: {
        tags: ['Income'],
        summary: 'List income records with search, category, date, sorting, and pagination',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['latest', 'oldest', 'highest', 'lowest'] },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated income list' } },
      },
      post: {
        tags: ['Income'],
        summary: 'Create an income entry',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/IncomeInput' } } },
        },
        responses: {
          201: { description: 'Income created' },
          400: { description: 'Validation error' },
        },
      },
    },
    '/api/income/{id}': {
      get: {
        tags: ['Income'],
        summary: 'Get a single income record by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Income retrieved' }, 404: { description: 'Not found' } },
      },
      put: {
        tags: ['Income'],
        summary: 'Update an income entry',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: { 'application/json': { schema: { $ref: '#/components/schemas/IncomeInput' } } },
        },
        responses: {
          200: { description: 'Income updated' },
          403: { description: 'Forbidden' },
          404: { description: 'Not found' },
        },
      },
      delete: {
        tags: ['Income'],
        summary: 'Delete an income entry',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Income deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/api/expenses': {
      get: {
        tags: ['Expenses'],
        summary: 'List expenses with search, category, date, sorting, and pagination',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'month', in: 'query', schema: { type: 'string' } },
          { name: 'startDate', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'endDate', in: 'query', schema: { type: 'string', format: 'date' } },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['latest', 'oldest', 'highest', 'lowest'] },
          },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: { 200: { description: 'Paginated expense list' } },
      },
      post: {
        tags: ['Expenses'],
        summary: 'Create an expense entry and evaluate budget alerts',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ExpenseInput' } },
          },
        },
        responses: {
          201: { description: 'Expense created' },
          400: { description: 'Validation error' },
        },
      },
    },
    '/api/expenses/{id}': {
      get: {
        tags: ['Expenses'],
        summary: 'Get a single expense record by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Expense retrieved' }, 404: { description: 'Not found' } },
      },
      put: {
        tags: ['Expenses'],
        summary: 'Update an expense entry',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ExpenseInput' } },
          },
        },
        responses: { 200: { description: 'Expense updated' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Expenses'],
        summary: 'Delete an expense entry',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Expense deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/api/budgets': {
      get: {
        tags: ['Budgets'],
        summary: 'List monthly budgets with computed usage and alerts',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'Budgets retrieved' } },
      },
      post: {
        tags: ['Budgets'],
        summary: 'Create a monthly budget',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BudgetInput' } } },
        },
        responses: {
          201: { description: 'Budget created' },
          409: { description: 'Duplicate budget for month/category' },
        },
      },
    },
    '/api/budgets/{id}': {
      get: {
        tags: ['Budgets'],
        summary: 'Get budget details and usage by ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Budget retrieved' }, 404: { description: 'Not found' } },
      },
      put: {
        tags: ['Budgets'],
        summary: 'Update a monthly budget',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BudgetInput' } } },
        },
        responses: { 200: { description: 'Budget updated' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Budgets'],
        summary: 'Delete a monthly budget',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Budget deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List user categories (seeds defaults automatically)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['income', 'expense'] } },
        ],
        responses: { 200: { description: 'Categories retrieved' } },
      },
      post: {
        tags: ['Categories'],
        summary: 'Create a custom category',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CategoryInput' } },
          },
        },
        responses: {
          201: { description: 'Category created' },
          409: { description: 'Duplicate category' },
        },
      },
    },
    '/api/categories/{id}': {
      put: {
        tags: ['Categories'],
        summary: 'Update a category',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/CategoryInput' } },
          },
        },
        responses: { 200: { description: 'Category updated' }, 404: { description: 'Not found' } },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Delete a custom category',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Category deleted' },
          400: { description: 'Cannot delete default category' },
        },
      },
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List user alerts and notifications',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'unread', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        ],
        responses: { 200: { description: 'Notifications retrieved' } },
      },
    },
    '/api/notifications/{id}/read': {
      put: {
        tags: ['Notifications'],
        summary: 'Mark notification as read',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Marked as read' } },
      },
    },
    '/api/notifications/{id}': {
      delete: {
        tags: ['Notifications'],
        summary: 'Delete notification',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Notification deleted' } },
      },
    },
    '/api/analytics/dashboard': {
      get: {
        tags: ['Analytics'],
        summary: 'Get dashboard summary, budget progress, recent transactions, and trends',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'Dashboard summary retrieved' } },
      },
    },
    '/api/analytics/monthly': {
      get: {
        tags: ['Analytics'],
        summary: 'Get monthly income, expenses, and savings trend series',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'months', in: 'query', schema: { type: 'integer', default: 6 } }],
        responses: { 200: { description: 'Monthly trend retrieved' } },
      },
    },
    '/api/analytics/category': {
      get: {
        tags: ['Analytics'],
        summary: 'Get category-wise income and expense breakdown',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'Category breakdown retrieved' } },
      },
    },
    '/api/analytics/income-vs-expense': {
      get: {
        tags: ['Analytics'],
        summary: 'Get aggregated income vs expense comparison and totals',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'months', in: 'query', schema: { type: 'integer', default: 6 } }],
        responses: { 200: { description: 'Income vs expense comparison retrieved' } },
      },
    },
    '/api/analytics/yearly': {
      get: {
        tags: ['Analytics'],
        summary: 'Get multi-year income, expense, savings, and savings rate comparison',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'years', in: 'query', schema: { type: 'integer', default: 3 } }],
        responses: { 200: { description: 'Yearly comparison retrieved' } },
      },
    },
    '/api/income/export': {
      get: {
        tags: ['Income'],
        summary: 'Export filtered income records as CSV',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'CSV stream returned' } },
      },
    },
    '/api/income/import': {
      post: {
        tags: ['Income'],
        summary: 'Import income records from CSV payload',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Income records imported' } },
      },
    },
    '/api/expenses/export': {
      get: {
        tags: ['Expenses'],
        summary: 'Export filtered expense records as CSV',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'CSV stream returned' } },
      },
    },
    '/api/expenses/import': {
      post: {
        tags: ['Expenses'],
        summary: 'Import expense records from CSV payload',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Expense records imported' } },
      },
    },
    '/api/goals': {
      get: {
        tags: ['Goals'],
        summary: 'List savings goals and aggregate goal progress',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Goals retrieved' } },
      },
      post: {
        tags: ['Goals'],
        summary: 'Create a savings goal',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Goal created' } },
      },
    },
    '/api/goals/{id}/contribute': {
      post: {
        tags: ['Goals'],
        summary: 'Contribute funds to a savings goal and emit milestone alerts',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Contribution recorded' } },
      },
    },
    '/api/notifications/check-alerts': {
      post: {
        tags: ['Notifications'],
        summary: 'Evaluate upcoming recurring payments and low balance thresholds',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Alerts evaluated' } },
      },
    },
    '/api/reports/monthly': {
      get: {
        tags: ['Reports'],
        summary: 'Get structured monthly financial summary JSON report',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'Monthly report retrieved' } },
      },
    },
    '/api/reports/monthly/pdf': {
      get: {
        tags: ['Reports'],
        summary: 'Download monthly financial statement as PDF',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'PDF stream returned' } },
      },
    },
    '/api/reports/monthly/csv': {
      get: {
        tags: ['Reports'],
        summary: 'Download monthly transactions and summary as CSV',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'month', in: 'query', schema: { type: 'string', example: '2026-12' } },
        ],
        responses: { 200: { description: 'CSV stream returned' } },
      },
    },
  },
};

module.exports = swaggerSpec;
