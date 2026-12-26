
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const common = { timestamps: true, underscored: true };

    const ServiceRequest = sequelize.define('ServiceRequest', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        requesterId: { type: DataTypes.INTEGER, allowNull: false },
        requestType: {
            type: DataTypes.ENUM('Equipment', 'Software'),
            allowNull: false
        },
        title: { type: DataTypes.STRING(200), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false },
        status: {
            type: DataTypes.ENUM('Pending', 'Approved', 'Rejected', 'Fulfilled', 'Cancelled'),
            defaultValue: 'Pending'
        }
    }, { ...common, tableName: 'service_requests' });

    const Approval = sequelize.define('Approval', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        requestId: { type: DataTypes.INTEGER, allowNull: false },
        approverId: { type: DataTypes.INTEGER, allowNull: false },
        status: {
            type: DataTypes.ENUM('Pending', 'Approved', 'Rejected'),
            defaultValue: 'Pending'
        },
        comments: DataTypes.TEXT,
        decidedAt: DataTypes.DATE
    }, { ...common, tableName: 'approvals' });

    const ApprovalHistory = sequelize.define('ApprovalHistory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        approvalId: { type: DataTypes.INTEGER, allowNull: false },
        oldStatus: DataTypes.STRING(30),
        newStatus: { type: DataTypes.STRING(30), allowNull: false },
        changedBy: { type: DataTypes.INTEGER, allowNull: false },
        comments: DataTypes.TEXT
    }, { ...common, tableName: 'approval_histories' });

    return { ServiceRequest, Approval, ApprovalHistory };
};
