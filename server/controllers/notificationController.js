const notificationService = require('../services/notificationService');
const {
    notificationQuerySchema,
    notificationIdSchema
} = require('../validators/notificationValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getNotifications = wrapAsync(async (req, res) => {
    const query = validate(notificationQuerySchema, req.query);
    const result = await notificationService.getNotifications(req.user, query);
    return res.status(200).json({
        success: true,
        notifications: result.notifications,
        unreadCount: result.unreadCount,
        pagination: result.pagination
    });
});

const markNotificationAsRead = wrapAsync(async (req, res) => {
    const notificationId = validate(notificationIdSchema, req.params.id);
    const notification = await notificationService.markNotificationAsRead(
        req.user,
        notificationId
    );
    return res.status(200).json({
        success: true,
        message: 'Notification marked as read.',
        notification
    });
});

const markAllNotificationsAsRead = wrapAsync(async (req, res) => {
    const result = await notificationService.markAllNotificationsAsRead(req.user);
    return res.status(200).json({
        success: true,
        message: 'All notifications marked as read.',
        updatedCount: result.updatedCount,
        unreadCount: result.unreadCount
    });
});

module.exports = {
    getNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
};
