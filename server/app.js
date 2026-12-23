const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const ticketRoutes = require('./routes/ticketRoutes');

const app = express();

// Security middleware
app.use(helmet());

// Allow frontend communication
app.use(cors());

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