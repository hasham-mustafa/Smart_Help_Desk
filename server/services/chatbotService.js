const { Op } = require('sequelize');
const {
    sequelize,
    ChatbotRule,
    ChatbotSession,
    KnowledgeArticle,
    KnowledgeCategory,
    User
} = require('../models');

const fallbackResponse = 'Sorry, I could not find a matching answer. Please try different keywords or contact support.';
const stopWords = new Set([
    'the', 'and', 'for', 'with', 'how', 'what', 'this', 'that', 'from', 'your',
    'you', 'are', 'can', 'not', 'but', 'have', 'has', 'was', 'were', 'will',
    'would', 'could', 'should', 'about', 'into', 'when', 'where', 'which',
    'there', 'their', 'them', 'they', 'does', 'did', 'done', 'use', 'using',
    'get', 'set', 'its', 'our', 'out', 'off', 'all', 'any', 'more', 'most',
    'some', 'than', 'then', 'only', 'also', 'may', 'might', 'must', 'need',
    'needs', 'please'
]);

const articleAttributes = [
    'id',
    'categoryId',
    'authorId',
    'title',
    'content',
    'isPublished',
    'createdAt',
    'updatedAt'
];

const articleIncludes = [
    {
        model: KnowledgeCategory,
        as: 'category',
        attributes: ['id', 'name']
    },
    {
        model: User,
        as: 'author',
        attributes: ['id', 'fullName']
    }
];

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getActorId = (user) => {
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
        throw httpError(400, 'An authenticated user is required for this operation.');
    }
    return user.id;
};

const normalizeMessage = (messageInput) => {
    if (typeof messageInput !== 'string') {
        throw httpError(400, 'Message must be a non-empty string of at most 1000 characters.');
    }
    const message = messageInput.trim();
    if (!message || message.length > 1000) {
        throw httpError(400, 'Message must be a non-empty string of at most 1000 characters.');
    }
    return message;
};

const matchRule = (rules, message) => {
    const normalizedMessage = message.toLowerCase();
    let matched = null;

    for (const rule of rules) {
        const keyword = typeof rule.keyword === 'string' ? rule.keyword.trim() : '';
        if (!keyword) {
            continue;
        }
        if (!normalizedMessage.includes(keyword.toLowerCase())) {
            continue;
        }
        if (
            !matched
            || keyword.length > matched.keyword.length
            || (keyword.length === matched.keyword.length && rule.id < matched.id)
        ) {
            matched = {
                id: rule.id,
                keyword,
                response: rule.response
            };
        }
    }

    return matched;
};

const extractKeywords = (text) => {
    if (typeof text !== 'string') {
        return [];
    }
    const words = text
        .toLowerCase()
        .split(/[^a-z0-9]+/i)
        .filter((word) => word.length >= 3 && !stopWords.has(word));

    return [...new Set(words)].slice(0, 8);
};

const suggestArticles = async (message, matchedRule) => {
    const source = matchedRule ? `${message} ${matchedRule.keyword}` : message;
    const keywords = extractKeywords(source);
    if (keywords.length === 0) {
        return [];
    }

    const conditions = [];
    for (const keyword of keywords) {
        conditions.push({ title: { [Op.iLike]: `%${keyword}%` } });
        conditions.push({ content: { [Op.iLike]: `%${keyword}%` } });
    }

    const articles = await KnowledgeArticle.findAll({
        where: {
            isPublished: true,
            [Op.or]: conditions
        },
        attributes: articleAttributes,
        include: articleIncludes,
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: 5
    });

    return articles.map((article) => article.get({ plain: true }));
};

const sendMessage = async (user, messageInput) => {
    const userId = getActorId(user);
    const message = normalizeMessage(messageInput);

    const activeRules = await ChatbotRule.findAll({
        where: { isActive: true },
        attributes: ['id', 'keyword', 'response'],
        order: [['id', 'ASC']]
    });
    const matchedRule = matchRule(activeRules, message);
    const reply = matchedRule ? matchedRule.response : fallbackResponse;
    const suggestedArticles = await suggestArticles(message, matchedRule);
    const timestamp = new Date().toISOString();

    const session = await sequelize.transaction(async (transaction) => {
        let activeSession = await ChatbotSession.findOne({
            where: { userId, status: 'Active' },
            order: [['id', 'DESC']],
            transaction,
            lock: transaction.LOCK.UPDATE
        });

        const userEntry = {
            role: 'user',
            message,
            timestamp
        };
        const botEntry = {
            role: 'bot',
            message: reply,
            matchedRuleId: matchedRule ? matchedRule.id : null,
            fallback: !matchedRule,
            suggestedArticleIds: suggestedArticles.map((article) => article.id),
            timestamp
        };

        if (!activeSession) {
            activeSession = await ChatbotSession.create({
                userId,
                status: 'Active',
                conversation: [userEntry, botEntry]
            }, { transaction });
        } else {
            const existing = Array.isArray(activeSession.conversation)
                ? activeSession.conversation
                : [];
            await activeSession.update({
                conversation: [...existing, userEntry, botEntry].slice(-50)
            }, { transaction });
        }

        return activeSession;
    });

    return {
        reply,
        fallback: !matchedRule,
        matchedRule,
        suggestedArticles,
        sessionId: session.id
    };
};

module.exports = {
    sendMessage
};
