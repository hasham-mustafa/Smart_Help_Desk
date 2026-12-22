const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const TeamMember = sequelize.define('TeamMember', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },

        teamId: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        userId: {
            type: DataTypes.INTEGER,
            allowNull: false
        },

        joinedAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        }
    }, {
        tableName: 'team_members',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                unique: true,
                fields: ['team_id', 'user_id']
            }
        ]
    });

    return TeamMember;
};