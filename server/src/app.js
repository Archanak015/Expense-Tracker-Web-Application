const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const swaggerUi = require('swagger-ui-express');

const { tracingMiddleware } = require('./config/tracing');
const healthController = require('./controllers/healthController');
const { requestLogger } = require('./middleware/loggerMiddleware');
const { applySecurityMiddleware } = require('./middleware/securityMiddleware');
const { metricsMiddleware, metricsEndpoint } = require('./middleware/metricsMiddleware');
const { notFoundHandler } = require('./middleware/notFoundMiddleware');
const { errorHandler } = require('./middleware/errorMiddleware');
const swaggerSpec = require('./docs/swagger');
const telemetryRoutes = require('./routes/telemetryRoutes');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const incomeRoutes = require('./routes/incomeRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const goalRoutes = require('./routes/goalRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.set('trust proxy', 1);
app.use(tracingMiddleware);
app.use(requestLogger);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

applySecurityMiddleware(app);
app.use(metricsMiddleware);

app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

app.get('/health', healthController.getHealth);
app.get('/api/health', healthController.getHealth);
app.get('/ready', healthController.getReadiness);
app.get('/api/ready', healthController.getReadiness);
app.get('/live', healthController.getLiveness);
app.get('/api/live', healthController.getLiveness);

app.get('/metrics', metricsEndpoint);
app.use('/api/telemetry', telemetryRoutes);

app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/user', userRoutes);
app.use('/api/income', incomeRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/budget', budgetRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
