
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const common = { timestamps: true, underscored: true };

    const TicketCategory = sequelize.define('TicketCategory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        description: DataTypes.TEXT,
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
    }, { ...common, tableName: 'ticket_categories' });

    const Ticket = sequelize.define('Ticket', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketNumber: { type: DataTypes.STRING(30), allowNull: false, unique: true },
        title: { type: DataTypes.STRING(200), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: false },
        priority: {
            type: DataTypes.ENUM('Low', 'Medium', 'High', 'Critical'),
            defaultValue: 'Medium'
        },
        status: {
            type: DataTypes.ENUM(
                'Open', 'Assigned', 'In Progress', 'Waiting for User',
                'Resolved', 'Closed', 'Reopened'
            ),
            defaultValue: 'Open'
        },
        requesterId: { type: DataTypes.INTEGER, allowNull: false },
        categoryId: { type: DataTypes.INTEGER, allowNull: false },
        assetId: { type: DataTypes.INTEGER, allowNull: true },
        firstResponseAt: DataTypes.DATE,
        responseDueAt: DataTypes.DATE,
        resolutionDueAt: DataTypes.DATE,
        resolvedAt: DataTypes.DATE,
        closedAt: DataTypes.DATE
    }, {
        ...common,
        tableName: 'tickets',
        indexes: [
            { fields: ['status'] },
            { fields: ['priority'] },
            { fields: ['requester_id'] },
            { fields: ['category_id'] }
        ]
    });

    const TicketAssignment = sequelize.define('TicketAssignment', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false },
        teamId: { type: DataTypes.INTEGER, allowNull: true },
        technicianId: { type: DataTypes.INTEGER, allowNull: true },
        assignedBy: { type: DataTypes.INTEGER, allowNull: false },
        assignedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        unassignedAt: DataTypes.DATE
    }, { ...common, tableName: 'ticket_assignments' });

    const TicketComment = sequelize.define('TicketComment', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        message: { type: DataTypes.TEXT, allowNull: false },
        isInternal: { type: DataTypes.BOOLEAN, defaultValue: false }
    }, { ...common, tableName: 'ticket_comments' });

    const TicketAttachment = sequelize.define('TicketAttachment', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false },
        uploadedBy: { type: DataTypes.INTEGER, allowNull: false },
        originalName: { type: DataTypes.STRING(255), allowNull: false },
        storedName: { type: DataTypes.STRING(255), allowNull: false },
        filePath: { type: DataTypes.STRING(500), allowNull: false },
        mimeType: DataTypes.STRING(100),
        fileSize: DataTypes.BIGINT
    }, { ...common, tableName: 'ticket_attachments' });

    const TicketStatusHistory = sequelize.define('TicketStatusHistory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false },
        oldStatus: DataTypes.STRING(50),
        newStatus: { type: DataTypes.STRING(50), allowNull: false },
        changedBy: { type: DataTypes.INTEGER, allowNull: false },
        note: DataTypes.TEXT
    }, { ...common, tableName: 'ticket_status_histories' });

    const AssignmentRule = sequelize.define('AssignmentRule', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        categoryId: { type: DataTypes.INTEGER, allowNull: false },
        teamId: { type: DataTypes.INTEGER, allowNull: false },
        maxWorkload: { type: DataTypes.INTEGER, defaultValue: 10 },
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
    }, { ...common, tableName: 'assignment_rules' });

    const SLAPolicy = sequelize.define('SLAPolicy', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        categoryId: { type: DataTypes.INTEGER, allowNull: false },
        priority: {
            type: DataTypes.ENUM('Low', 'Medium', 'High', 'Critical'),
            allowNull: false
        },
        responseTimeMinutes: { type: DataTypes.INTEGER, allowNull: false },
        resolutionTimeMinutes: { type: DataTypes.INTEGER, allowNull: false },
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
    }, {
        ...common,
        tableName: 'sla_policies',
        indexes: [{ unique: true, fields: ['category_id', 'priority'] }]
    });

    const TicketEscalation = sequelize.define('TicketEscalation', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false },
        reason: { type: DataTypes.TEXT, allowNull: false },
        escalationLevel: { type: DataTypes.INTEGER, defaultValue: 1 },
        escalatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        resolvedAt: DataTypes.DATE
    }, { ...common, tableName: 'ticket_escalations' });

    return {
        TicketCategory, Ticket, TicketAssignment, TicketComment,
        TicketAttachment, TicketStatusHistory, AssignmentRule,
        SLAPolicy, TicketEscalation
    };
};
