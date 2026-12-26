const { Op } = require('sequelize');
const { KnowledgeArticle, KnowledgeCategory, User } = require('../models');

const managementRoles = ['Admin'];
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

const categoryInclude = {
    model: KnowledgeCategory,
    as: 'category',
    attributes: ['id', 'name']
};

const authorInclude = {
    model: User,
    as: 'author',
    attributes: ['id', 'fullName']
};

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getPositiveId = (value, label) => {
    if (
        (typeof value !== 'number' && typeof value !== 'string')
        || (typeof value === 'string' && !/^\d+$/.test(value.trim()))
    ) {
        throw httpError(400, `A valid ${label} is required.`);
    }

    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const getActorId = (user) => {
    if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
        throw httpError(400, 'An authenticated user is required for this operation.');
    }
    return user.id;
};

const userHasAnyRole = (user, roles) => Array.isArray(user.roles)
    && user.roles.some((role) => roles.includes(role.name));

const canManageArticles = (user) => userHasAnyRole(user, managementRoles);

const ensureArticleManager = (user) => {
    getActorId(user);
    if (!canManageArticles(user)) {
        throw httpError(403, 'Only authorized roles can manage knowledge articles.');
    }
};

const parsePageValue = (value, label, fallback, max) => {
    if (value === undefined) {
        return fallback;
    }
    if (typeof value !== 'number' && typeof value !== 'string') {
        throw httpError(400, `${label} must be an integer.`);
    }
    if (typeof value === 'string' && !/^\d+$/.test(value.trim())) {
        throw httpError(400, `${label} must be an integer.`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || (max && parsed > max)) {
        throw httpError(
            400,
            max
                ? `${label} must be an integer between 1 and ${max}.`
                : `${label} must be a positive integer.`
        );
    }
    return parsed;
};

const parseBooleanValue = (value, label) => {
    if (value === undefined) {
        return false;
    }
    if (typeof value === 'boolean') {
        return value;
    }
    if (value === 'true') {
        return true;
    }
    if (value === 'false') {
        return false;
    }
    throw httpError(400, `${label} must be a boolean.`);
};

const parseOptionalText = (value, label, maxLength) => {
    if (value === undefined) {
        return '';
    }
    if (typeof value !== 'string' || value.length > maxLength) {
        throw httpError(400, `${label} must be a string of at most ${maxLength} characters.`);
    }
    return value.trim();
};

const validateArticleInput = (input, isUpdate = false) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw httpError(400, 'Knowledge article details must be an object.');
    }

    const allowedFields = ['categoryId', 'title', 'content'];
    if (Object.keys(input).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Knowledge article details contain unsupported fields.');
    }
    if (isUpdate && Object.keys(input).length === 0) {
        throw httpError(400, 'At least one knowledge article field must be provided.');
    }

    const value = { ...input };
    if (!isUpdate || value.categoryId !== undefined) {
        if (value.categoryId === undefined) {
            throw httpError(400, 'categoryId is required.');
        }
        value.categoryId = getPositiveId(value.categoryId, 'knowledge category ID');
    }

    if (!isUpdate || value.title !== undefined) {
        if (
            typeof value.title !== 'string'
            || !value.title.trim()
            || value.title.trim().length > 200
        ) {
            throw httpError(400, 'Title must be a non-empty string of at most 200 characters.');
        }
        value.title = value.title.trim();
    }

    if (!isUpdate || value.content !== undefined) {
        if (typeof value.content !== 'string' || !value.content.trim()) {
            throw httpError(400, 'Content must be a non-empty string.');
        }
        value.content = value.content.trim();
        if (value.content.length > 50000) {
            throw httpError(400, 'Content cannot exceed 50000 characters.');
        }
    }

    return value;
};

const ensureCategory = async (categoryId, transaction) => {
    const category = await KnowledgeCategory.findByPk(categoryId, {
        attributes: ['id'],
        transaction
    });
    if (!category) {
        throw httpError(400, 'The selected knowledge category does not exist.');
    }
};

const fetchArticle = (articleId, transaction) => KnowledgeArticle.findByPk(articleId, {
    attributes: articleAttributes,
    include: [categoryInclude, authorInclude],
    transaction
});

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

const createKnowledgeArticle = async (user, input) => {
    ensureArticleManager(user);
    const authorId = getActorId(user);
    const value = validateArticleInput(input);

    await ensureCategory(value.categoryId);
    const article = await KnowledgeArticle.create({
        categoryId: value.categoryId,
        authorId,
        title: value.title,
        content: value.content,
        isPublished: false
    });

    return (await fetchArticle(article.id)).get({ plain: true });
};

const getArticles = async (user, query = {}) => {
    getActorId(user);
    if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw httpError(400, 'Article filters must be an object.');
    }
    const allowedFields = [
        'page',
        'limit',
        'categoryId',
        'includeDrafts',
        'sortBy',
        'sortOrder'
    ];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Article filters contain unsupported fields.');
    }

    const page = parsePageValue(query.page, 'page', 1);
    const limit = parsePageValue(query.limit, 'limit', 20, 100);
    const sortBy = query.sortBy || 'createdAt';
    const sortableFields = ['id', 'title', 'categoryId', 'createdAt', 'updatedAt'];
    if (!sortableFields.includes(sortBy)) {
        throw httpError(400, 'sortBy is not a supported knowledge article field.');
    }
    const sortOrder = typeof query.sortOrder === 'string'
        ? query.sortOrder.toUpperCase()
        : query.sortOrder === undefined ? 'DESC' : '';
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw httpError(400, 'sortOrder must be ASC or DESC.');
    }
    const includeDrafts = parseBooleanValue(query.includeDrafts, 'includeDrafts') && canManageArticles(user);
    const where = {};
    if (!includeDrafts) {
        where.isPublished = true;
    }
    if (query.categoryId !== undefined) {
        where.categoryId = getPositiveId(query.categoryId, 'knowledge category ID');
    }

    const result = await KnowledgeArticle.findAndCountAll({
        where,
        attributes: articleAttributes,
        include: [categoryInclude, authorInclude],
        order: [[sortBy, sortOrder], ['id', sortOrder]],
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        articles: result.rows.map((article) => article.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const getArticleById = async (user, id) => {
    const actorId = getActorId(user);
    const articleId = getPositiveId(id, 'article ID');
    const article = await fetchArticle(articleId);

    if (!article) {
        throw httpError(404, 'Knowledge article not found.');
    }
    const canViewDraft = canManageArticles(user) || article.authorId === actorId;
    if (!article.isPublished && !canViewDraft) {
        throw httpError(404, 'Knowledge article not found.');
    }

    return article.get({ plain: true });
};

const updateKnowledgeArticle = async (user, id, input) => {
    ensureArticleManager(user);
    const articleId = getPositiveId(id, 'article ID');
    const value = validateArticleInput(input, true);

    if (value.categoryId !== undefined) {
        await ensureCategory(value.categoryId);
    }

    const article = await KnowledgeArticle.findByPk(articleId);
    if (!article) {
        throw httpError(404, 'Knowledge article not found.');
    }

    await article.update(value);
    return (await fetchArticle(articleId)).get({ plain: true });
};

const publishKnowledgeArticle = async (user, id) => {
    ensureArticleManager(user);
    const articleId = getPositiveId(id, 'article ID');
    const article = await KnowledgeArticle.findByPk(articleId);
    if (!article) {
        throw httpError(404, 'Knowledge article not found.');
    }

    if (!article.isPublished) {
        await article.update({ isPublished: true });
    }
    return (await fetchArticle(articleId)).get({ plain: true });
};

const unpublishKnowledgeArticle = async (user, id) => {
    ensureArticleManager(user);
    const articleId = getPositiveId(id, 'article ID');
    const article = await KnowledgeArticle.findByPk(articleId);
    if (!article) {
        throw httpError(404, 'Knowledge article not found.');
    }

    if (article.isPublished) {
        await article.update({ isPublished: false });
    }
    return (await fetchArticle(articleId)).get({ plain: true });
};

const searchKnowledgeArticles = async (user, query = {}) => {
    getActorId(user);
    if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw httpError(400, 'Article search filters must be an object.');
    }
    const allowedFields = ['page', 'limit', 'q', 'categoryId', 'sortBy', 'sortOrder'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Article search filters contain unsupported fields.');
    }

    const page = parsePageValue(query.page, 'page', 1);
    const limit = parsePageValue(query.limit, 'limit', 20, 100);
    const sortBy = query.sortBy || 'createdAt';
    const sortableFields = ['id', 'title', 'categoryId', 'createdAt', 'updatedAt'];
    if (!sortableFields.includes(sortBy)) {
        throw httpError(400, 'sortBy is not a supported knowledge article field.');
    }
    const sortOrder = typeof query.sortOrder === 'string'
        ? query.sortOrder.toUpperCase()
        : query.sortOrder === undefined ? 'DESC' : '';
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw httpError(400, 'sortOrder must be ASC or DESC.');
    }
    const searchTerm = parseOptionalText(query.q, 'q', 200);
    const where = { isPublished: true };

    if (query.categoryId !== undefined) {
        where.categoryId = getPositiveId(query.categoryId, 'knowledge category ID');
    }
    if (searchTerm) {
        const matchingCategories = await KnowledgeCategory.findAll({
            where: { name: { [Op.iLike]: `%${searchTerm}%` } },
            attributes: ['id']
        });
        const categoryIds = matchingCategories.map((category) => category.id);
        const conditions = [
            { title: { [Op.iLike]: `%${searchTerm}%` } },
            { content: { [Op.iLike]: `%${searchTerm}%` } }
        ];
        if (categoryIds.length) {
            conditions.push({ categoryId: { [Op.in]: categoryIds } });
        }
        where[Op.or] = conditions;
    }

    const result = await KnowledgeArticle.findAndCountAll({
        where,
        attributes: articleAttributes,
        include: [categoryInclude, authorInclude],
        order: [[sortBy, sortOrder], ['id', sortOrder]],
        limit,
        offset: (page - 1) * limit,
        distinct: true
    });

    return {
        articles: result.rows.map((article) => article.get({ plain: true })),
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const getSuggestedArticles = async (user, query = {}) => {
    const actorId = getActorId(user);
    if (!query || typeof query !== 'object' || Array.isArray(query)) {
        throw httpError(400, 'Suggestion filters must be an object.');
    }
    const allowedFields = ['articleId', 'categoryId', 'q', 'limit'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Suggestion filters contain unsupported fields.');
    }

    const limit = parsePageValue(query.limit, 'limit', 5, 20);
    const requestedArticleId = query.articleId === undefined
        ? undefined
        : getPositiveId(query.articleId, 'article ID');
    const requestedCategoryId = query.categoryId === undefined
        ? undefined
        : getPositiveId(query.categoryId, 'knowledge category ID');
    const searchTerm = parseOptionalText(query.q, 'q', 200);

    if (
        requestedArticleId === undefined
        && requestedCategoryId === undefined
        && !searchTerm
    ) {
        throw httpError(400, 'Provide articleId, categoryId, or q to get suggestions.');
    }

    let sourceArticle = null;
    if (requestedArticleId !== undefined) {
        sourceArticle = await KnowledgeArticle.findByPk(requestedArticleId, {
            attributes: ['id', 'categoryId', 'authorId', 'title', 'content', 'isPublished']
        });
        if (!sourceArticle) {
            throw httpError(404, 'Knowledge article not found.');
        }
        const canViewDraft = canManageArticles(user) || sourceArticle.authorId === actorId;
        if (!sourceArticle.isPublished && !canViewDraft) {
            throw httpError(404, 'Knowledge article not found.');
        }
    }

    const baseCategoryId = requestedCategoryId !== undefined
        ? requestedCategoryId
        : (sourceArticle ? sourceArticle.categoryId : undefined);
    const keywordSource = searchTerm || (
        sourceArticle ? `${sourceArticle.title} ${sourceArticle.content}` : ''
    );
    const keywords = extractKeywords(keywordSource);

    const conditions = [];
    if (baseCategoryId !== undefined) {
        conditions.push({ categoryId: baseCategoryId });
    }
    for (const keyword of keywords) {
        conditions.push({ title: { [Op.iLike]: `%${keyword}%` } });
        conditions.push({ content: { [Op.iLike]: `%${keyword}%` } });
    }
    if (conditions.length === 0) {
        return [];
    }

    const where = {
        isPublished: true,
        [Op.or]: conditions
    };
    if (requestedArticleId !== undefined) {
        where.id = { [Op.ne]: requestedArticleId };
    }

    const candidates = await KnowledgeArticle.findAll({
        where,
        attributes: articleAttributes,
        include: [categoryInclude, authorInclude],
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: 100
    });

    return candidates
        .map((article) => {
            const plain = article.get({ plain: true });
            const title = plain.title.toLowerCase();
            const content = plain.content.toLowerCase();
            let score = baseCategoryId !== undefined && plain.categoryId === baseCategoryId ? 3 : 0;
            for (const keyword of keywords) {
                if (title.includes(keyword)) {
                    score += 2;
                }
                if (content.includes(keyword)) {
                    score += 1;
                }
            }
            return { article: plain, score };
        })
        .sort((left, right) => (
            right.score - left.score
            || new Date(right.article.createdAt) - new Date(left.article.createdAt)
            || right.article.id - left.article.id
        ))
        .slice(0, limit)
        .map((item) => item.article);
};

module.exports = {
    createKnowledgeArticle,
    getArticles,
    getArticleById,
    updateKnowledgeArticle,
    publishKnowledgeArticle,
    unpublishKnowledgeArticle,
    searchKnowledgeArticles,
    getSuggestedArticles
};
