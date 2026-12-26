require('dotenv').config();

const app = require('./app');
const sequelize = require('./config/database');
const {
    startSlaEscalationJob,
    stopSlaEscalationJob
} = require('./services/slaEscalationJob');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        // Connect to database
        await sequelize.authenticate();

        console.log('Database connected successfully!');

        // Start Express server
        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
        startSlaEscalationJob();

        const shutdown = () => {
            stopSlaEscalationJob();
            server.close(async () => {
                try {
                    await sequelize.close();
                } catch (error) {
                    console.error('Database shutdown failed:', error.message);
                    process.exitCode = 1;
                }
            });
        };
        process.once('SIGINT', shutdown);
        process.once('SIGTERM', shutdown);

    } catch (error) {
        console.error('Unable to start server:', error.message);
        process.exit(1);
    }
};

startServer();