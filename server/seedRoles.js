
const { sequelize, Role } = require('./models');

const seedRoles = async () => {
    try {
        await sequelize.authenticate();

        const roles = [
            {
                name: 'Employee',
                description: 'Creates tickets and submits service requests.'
            },
            {
                name: 'Technician',
                description: 'Handles and resolves support tickets.'
            },
            {
                name: 'Team Lead',
                description: 'Manages support teams and ticket assignments.'
            },
            {
                name: 'Asset Manager',
                description: 'Manages organizational assets and licenses.'
            },
            {
                name: 'Admin',
                description: 'Manages the complete SmartHelpDesk system.'
            }
        ];

        for (const role of roles) {
            await Role.findOrCreate({
                where: { name: role.name },
                defaults: role
            });
        }

        console.log('Five system roles inserted successfully!');
    } catch (error) {
        console.error('Role seeding failed:', error.message);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
};

seedRoles();
