const { Op } = require('sequelize');
const { Notification, Role, User } = require('../models');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const parsePositiveId = (value, label) => {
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

const createNotification = async ({ userId, title, message }, transaction) => {
    if (!userId) {
        return null;
    }

    return Notification.create({
        userId,
        title,
        message
    }, { transaction });
};

const createNotificationsForUsers = async (userIds, { title, message }, transaction) => {
    const uniqueUserIds = [...new Set(
        (Array.isArray(userIds) ? userIds : [userIds])
            .map((id) => Number(id))
            .filter((id) => Number.isSafeInteger(id) && id > 0)
    )];

    if (uniqueUserIds.length === 0) {
        return [];
    }

    return Notification.bulkCreate(
        uniqueUserIds.map((userId) => ({ userId, title, message })),
        { transaction }
    );
};

const createNotificationsForRoles = async (
    roleNames,
    { title, message, excludeUserIds = [] },
    transaction
) => {
    if (!Array.isArray(roleNames) || roleNames.length === 0) {
        return [];
    }

    const excludedIds = excludeUserIds
        .map((id) => Number(id))
        .filter((id) => Number.isSafeInteger(id) && id > 0);
    const where = { isActive: true };
    if (excludedIds.length > 0) {
        where.id = { [Op.notIn]: excludedIds };
    }

    const users = await User.findAll({
        where,
        attributes: ['id'],
        include: [{
            model: Role,
            as: 'roles',
            attributes: ['id'],
            through: { attributes: [] },
            where: { name: { [Op.in]: roleNames } },
            required: true
        }],
        distinct: true,
        transaction
    });

    return createNotificationsForUsers(
        users.map((user) => user.id),
        { title, message },
        transaction
    );
};

const getNotifications = async (user, query = {}) => {
    const userId = parsePositiveId(user && user.id, 'user ID');
    const allowedFields = ['page', 'limit', 'unreadOnly'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Notification filters contain unsupported fields.');
    }

    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 20 : Number(query.limit);
    if (
        !Number.isSafeInteger(page) || page < 1
        || !Number.isSafeInteger(limit) || limit < 1 || limit > 100
    ) {
        throw httpError(400, 'page and limit must be positive integers, with limit at most 100.');
    }

    let unreadOnly = false;
    if (query.unreadOnly !== undefined) {
        if (typeof query.unreadOnly === 'boolean') {
            unreadOnly = query.unreadOnly;
        } else if (query.unreadOnly === 'true') {
            unreadOnly = true;
        } else if (query.unreadOnly === 'false') {
            unreadOnly = false;
        } else {
            throw httpError(400, 'unreadOnly must be a boolean.');
        }
    }

    const where = { userId };
    if (unreadOnly) {
        where.isRead = false;
    }

    const [result, unreadCount] = await Promise.all([
        Notification.findAndCountAll({
            where,
            order: [['createdAt', 'DESC'], ['id', 'DESC']],
            limit,
            offset: (page - 1) * limit
        }),
        Notification.count({ where: { userId, isRead: false } })
    ]);

    return {
        notifications: result.rows.map((notification) => notification.get({ plain: true })),
        unreadCount,
        pagination: {
            page,
            limit,
            total: result.count,
            totalPages: Math.ceil(result.count / limit)
        }
    };
};

const getRecentNotifications = async (userId, limit = 5, transaction) => Notification.findAll({
    where: { userId },
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit,
    transaction
});

const markNotificationAsRead = async (user, id) => {
    const userId = parsePositiveId(user && user.id, 'user ID');
    const notificationId = parsePositiveId(id, 'notification ID');

    const notification = await Notification.findByPk(notificationId);
    if (!notification || notification.userId !== userId) {
        throw httpError(404, 'Notification not found.');
    }

    if (!notification.isRead) {
        await notification.update({
            isRead: true,
            readAt: new Date()
        });
    }
    return notification.get({ plain: true });
};

const markAllNotificationsAsRead = async (user) => {
    const userId = parsePositiveId(user && user.id, 'user ID');
    const [updatedCount] = await Notification.update({
        isRead: true,
        readAt: new Date()
    }, {
        where: {
            userId,
            isRead: false
        }
    });

    const unreadCount = await Notification.count({
        where: { userId, isRead: false }
    });

    return { updatedCount, unreadCount };
};

module.exports = {
    createNotification,
    createNotificationsForUsers,
    createNotificationsForRoles,
    getNotifications,
    getRecentNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    parsePositiveId
};
