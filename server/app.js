const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const ticketCategoryRoutes = require('./routes/ticketCategoryRoutes');
const userRoutes = require('./routes/userRoutes');
const supportTeamRoutes = require('./routes/supportTeamRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const assetCategoryRoutes = require('./routes/assetCategoryRoutes');
const assetRoutes = require('./routes/assetRoutes');
const assetAssignmentRoutes = require('./routes/assetAssignmentRoutes');
const assetMaintenanceRoutes = require('./routes/assetMaintenanceRoutes');
const softwareLicenseRoutes = require('./routes/softwareLicenseRoutes');
const serviceRequestRoutes = require('./routes/serviceRequestRoutes');
const approvalRoutes = require('./routes/approvalRoutes');
const knowledgeCategoryRoutes = require('./routes/knowledgeCategoryRoutes');
const knowledgeArticleRoutes = require('./routes/knowledgeArticleRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const slaRoutes = require('./routes/slaRoutes');
const reportRoutes = require('./routes/reportRoutes');
const auditLogRoutes = require('./routes/auditLogRoutes');

const app = express();
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = allowedOrigins.length
    ? {
        origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            const error = new Error('This origin is not allowed by the CORS configuration.');
            error.status = 403;
            return callback(error);
        }
    }
    : undefined;

// Security middleware
app.use(helmet());

// Allow frontend communication
app.use(cors(corsOptions));

// Parse JSON request bodies
app.use(express.json());

// Parse URL-encoded data
app.use(express.urlencoded({ extended: true }));

// Test route
app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Welcome to SmartHelpDesk API!'
    });
});

// Health check route
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'SmartHelpDesk server is running!'
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/ticket-categories', ticketCategoryRoutes);
app.use('/api/users', userRoutes);
app.use('/api/support-teams', supportTeamRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/asset-categories', assetCategoryRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/asset-assignments', assetAssignmentRoutes);
app.use('/api/asset-maintenance', assetMaintenanceRoutes);
app.use('/api/software-licenses', softwareLicenseRoutes);
app.use('/api/service-requests', serviceRequestRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/knowledge-categories', knowledgeCategoryRoutes);
app.use('/api/knowledge-articles', knowledgeArticleRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/sla-policies', slaRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit-logs', auditLogRoutes);

// Handle undefined routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'API route not found'
    });
});

// Centralized error handling
app.use((err, req, res, next) => {
    console.error(err);

    const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
        ? err.status
        : 500;
    const message = status >= 500
        ? 'Internal Server Error'
        : err.message || 'Request failed';

    res.status(status).json({
        success: false,
        message
    });
});

module.exports = app;