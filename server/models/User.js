const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const User = sequelize.define('User', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        fullName: {
            type: DataTypes.STRING(100),
            allowNull: false
        },

        email: {
            type: DataTypes.STRING(150),
            allowNull: false,
            unique: true,
            validate: {
                isEmail: true
            }
        },

        passwordHash: {
            type: DataTypes.STRING(255),
            allowNull: false
        },

        phone: {
            type: DataTypes.STRING(20),
            allowNull: true
        },

        departmentId: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        branchId: {
            type: DataTypes.INTEGER,
            allowNull: true
        },

        isActive: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        },

        registrationStatus: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: 'Approved',
            validate: {
                isIn: [['Pending', 'Approved']]
            }
        }
    }, {
        tableName: 'users',
        timestamps: true,
        underscored: true
    });

    return User;
};