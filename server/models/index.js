
const sequelize = require('../config/database');

// Original organization and authentication models
const Role = require('./Role');
const User = require('./User');
const UserRole = require('./UserRole');
const Department = require('./Department');
const Branch = require('./Branch');
const SupportTeam = require('./SupportTeam');
const TeamMember = require('./TeamMember');

// New model modules
const ticketModels = require('./ticketModels');
const assetModels = require('./assetModels');
const workflowModels = require('./workflowModels');
const systemModels = require('./systemModels');

// Initialize all models
const models = {
    Role: Role(sequelize),
    User: User(sequelize),
    UserRole: UserRole(sequelize),
    Department: Department(sequelize),
    Branch: Branch(sequelize),
    SupportTeam: SupportTeam(sequelize),
    TeamMember: TeamMember(sequelize),

    ...ticketModels(sequelize),
    ...assetModels(sequelize),
    ...workflowModels(sequelize),
    ...systemModels(sequelize)
};

// Helper for one-to-many relationships
function hasMany(parent, child, foreignKey, childAlias, parentAlias) {
    models[parent].hasMany(models[child], {
        foreignKey,
        as: childAlias
    });

    models[child].belongsTo(models[parent], {
        foreignKey,
        as: parentAlias
    });
}

// Organization relationships
hasMany('Department', 'User', 'departmentId', 'employees', 'department');
hasMany('Branch', 'User', 'branchId', 'employees', 'branch');

models.User.belongsToMany(models.Role, {
    through: models.UserRole,
    foreignKey: 'userId',
    otherKey: 'roleId',
    as: 'roles'
});

models.Role.belongsToMany(models.User, {
    through: models.UserRole,
    foreignKey: 'roleId',
    otherKey: 'userId',
    as: 'users'
});

models.SupportTeam.belongsToMany(models.User, {
    through: models.TeamMember,
    foreignKey: 'teamId',
    otherKey: 'userId',
    as: 'members'
});

models.User.belongsToMany(models.SupportTeam, {
    through: models.TeamMember,
    foreignKey: 'userId',
    otherKey: 'teamId',
    as: 'supportTeams'
});

// Ticket relationships
hasMany('TicketCategory', 'Ticket', 'categoryId', 'tickets', 'category');
hasMany('User', 'Ticket', 'requesterId', 'requestedTickets', 'requester');
hasMany('Asset', 'Ticket', 'assetId', 'tickets', 'asset');

hasMany('Ticket', 'TicketAssignment', 'ticketId', 'assignments', 'ticket');
hasMany('Ticket', 'TicketComment', 'ticketId', 'comments', 'ticket');
hasMany('Ticket', 'TicketAttachment', 'ticketId', 'attachments', 'ticket');
hasMany('Ticket', 'TicketStatusHistory', 'ticketId', 'statusHistory', 'ticket');
hasMany('Ticket', 'TicketEscalation', 'ticketId', 'escalations', 'ticket');

hasMany('User', 'TicketComment', 'userId', 'ticketComments', 'author');
hasMany('User', 'TicketAttachment', 'uploadedBy', 'uploadedAttachments', 'uploader');
hasMany('User', 'TicketStatusHistory', 'changedBy', 'ticketChanges', 'changedByUser');

hasMany('SupportTeam', 'TicketAssignment', 'teamId', 'assignments', 'team');
hasMany('User', 'TicketAssignment', 'technicianId', 'technicianAssignments', 'technician');
hasMany('User', 'TicketAssignment', 'assignedBy', 'madeAssignments', 'assignedByUser');

hasMany('TicketCategory', 'AssignmentRule', 'categoryId', 'assignmentRules', 'category');
hasMany('SupportTeam', 'AssignmentRule', 'teamId', 'assignmentRules', 'team');

hasMany('TicketCategory', 'SLAPolicy', 'categoryId', 'slaPolicies', 'category');

// Asset relationships
hasMany('AssetCategory', 'Asset', 'categoryId', 'assets', 'category');
hasMany('Asset', 'AssetAssignment', 'assetId', 'assignments', 'asset');
hasMany('Asset', 'AssetMaintenance', 'assetId', 'maintenanceRecords', 'asset');
hasMany('Asset', 'AssetHistory', 'assetId', 'history', 'asset');

hasMany('User', 'AssetAssignment', 'userId', 'assetAssignments', 'assignedUser');
hasMany('User', 'AssetAssignment', 'assignedBy', 'madeAssetAssignments', 'assignedByUser');
hasMany('Department', 'AssetAssignment', 'departmentId', 'assetAssignments', 'department');
hasMany('User', 'AssetHistory', 'changedBy', 'assetChanges', 'changedByUser');

hasMany('SoftwareLicense', 'LicenseAllocation', 'licenseId', 'allocations', 'license');
hasMany('User', 'LicenseAllocation', 'userId', 'licenseAllocations', 'user');

// Approval relationships
hasMany('User', 'ServiceRequest', 'requesterId', 'serviceRequests', 'requester');
hasMany('ServiceRequest', 'Approval', 'requestId', 'approvals', 'request');
hasMany('User', 'Approval', 'approverId', 'approvalTasks', 'approver');
hasMany('Approval', 'ApprovalHistory', 'approvalId', 'history', 'approval');
hasMany('User', 'ApprovalHistory', 'changedBy', 'approvalChanges', 'changedByUser');

// Knowledge base relationships
hasMany('KnowledgeCategory', 'KnowledgeArticle', 'categoryId', 'articles', 'category');
hasMany('User', 'KnowledgeArticle', 'authorId', 'articles', 'author');
hasMany('KnowledgeArticle', 'ArticleFeedback', 'articleId', 'feedback', 'article');
hasMany('User', 'ArticleFeedback', 'userId', 'articleFeedback', 'user');

// System relationships
hasMany('User', 'Notification', 'userId', 'notifications', 'user');
hasMany('User', 'AuditLog', 'userId', 'auditLogs', 'user');
models.Ticket.hasOne(models.TicketSurvey, {
    foreignKey: 'ticketId',
    as: 'survey'
});

models.TicketSurvey.belongsTo(models.Ticket, {
    foreignKey: 'ticketId',
    as: 'ticket'
});
hasMany('User', 'TicketSurvey', 'requesterId', 'surveys', 'requester');

hasMany('TicketCategory', 'ChatbotRule', 'categoryId', 'chatbotRules', 'category');
hasMany('User', 'ChatbotSession', 'userId', 'chatbotSessions', 'user');
hasMany('Ticket', 'ChatbotSession', 'createdTicketId', 'chatbotSessions', 'createdTicket');

// Export all models and Sequelize connection
module.exports = {
    sequelize,
    ...models
};
