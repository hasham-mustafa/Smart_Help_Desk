const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const SupportTeam = sequelize.define('SupportTeam', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        name: {
            type: DataTypes.STRING(100),
            allowNull: false,
            unique: true
        },

        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },

        isActive: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        }
    }, {
        tableName: 'support_teams',
        timestamps: true,
        underscored: true
    });

    return SupportTeam;
};