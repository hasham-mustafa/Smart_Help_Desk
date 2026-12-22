
const { sequelize } = require('./models');

const syncDatabase = async () => {
    try {
        console.log('Starting database synchronization...');

        await sequelize.authenticate();

        // Create missing tables and their relationships.
        // Do not use alter or force here.
        await sequelize.sync();

        console.log('All SmartHelpDesk tables created successfully!');
    } catch (error) {
        console.error('Database synchronization failed:', error);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
};

syncDatabase();
