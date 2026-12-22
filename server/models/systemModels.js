
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const common = { timestamps: true, underscored: true };

    const KnowledgeCategory = sequelize.define('KnowledgeCategory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name: { type: DataTypes.STRING(100), allowNull: false, unique: true }
    }, { ...common, tableName: 'knowledge_categories' });

    const KnowledgeArticle = sequelize.define('KnowledgeArticle', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        categoryId: { type: DataTypes.INTEGER, allowNull: false },
        authorId: { type: DataTypes.INTEGER, allowNull: false },
        title: { type: DataTypes.STRING(200), allowNull: false },
        content: { type: DataTypes.TEXT, allowNull: false },
        isPublished: { type: DataTypes.BOOLEAN, defaultValue: false }
    }, {
        ...common,
        tableName: 'knowledge_articles',
        indexes: [{ fields: ['title'] }]
    });

    const ArticleFeedback = sequelize.define('ArticleFeedback', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        articleId: { type: DataTypes.INTEGER, allowNull: false },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        isHelpful: { type: DataTypes.BOOLEAN, allowNull: false },
        comments: DataTypes.TEXT
    }, { ...common, tableName: 'article_feedback' });

    const Notification = sequelize.define('Notification', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        title: { type: DataTypes.STRING(150), allowNull: false },
        message: { type: DataTypes.TEXT, allowNull: false },
        isRead: { type: DataTypes.BOOLEAN, defaultValue: false },
        readAt: DataTypes.DATE
    }, { ...common, tableName: 'notifications' });

    const AuditLog = sequelize.define('AuditLog', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        action: { type: DataTypes.STRING(100), allowNull: false },
        entityType: { type: DataTypes.STRING(100), allowNull: false },
        entityId: { type: DataTypes.INTEGER, allowNull: false },
        oldValues: DataTypes.JSONB,
        newValues: DataTypes.JSONB,
        ipAddress: DataTypes.STRING(45)
    }, { ...common, tableName: 'audit_logs' });

    const TicketSurvey = sequelize.define('TicketSurvey', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        ticketId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
        requesterId: { type: DataTypes.INTEGER, allowNull: false },
        rating: {
            type: DataTypes.INTEGER,
            allowNull: false,
            validate: { min: 1, max: 5 }
        },
        feedback: DataTypes.TEXT,
        submittedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
    }, { ...common, tableName: 'ticket_surveys' });

    const ChatbotRule = sequelize.define('ChatbotRule', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        keyword: { type: DataTypes.STRING(150), allowNull: false },
        response: { type: DataTypes.TEXT, allowNull: false },
        categoryId: { type: DataTypes.INTEGER, allowNull: true },
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
    }, { ...common, tableName: 'chatbot_rules' });

    const ChatbotSession = sequelize.define('ChatbotSession', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        status: {
            type: DataTypes.ENUM('Active', 'Completed'),
            defaultValue: 'Active'
        },
        conversation: { type: DataTypes.JSONB, defaultValue: [] },
        createdTicketId: { type: DataTypes.INTEGER, allowNull: true }
    }, { ...common, tableName: 'chatbot_sessions' });

    return {
        KnowledgeCategory, KnowledgeArticle, ArticleFeedback,
        Notification, AuditLog, TicketSurvey, ChatbotRule, ChatbotSession
    };
};
