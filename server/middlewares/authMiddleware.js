const jwt = require('jsonwebtoken');
const { Role, User } = require('../models');
const toSafeUserProfile = require('../utils/toSafeUserProfile');

const authenticateToken = async (req, res, next) => {
    const authorization = req.get('authorization');
    const bearerMatch = authorization && authorization.match(/^Bearer\s+(\S+)$/i);

    if (!bearerMatch) {
        return res.status(401).json({
            success: false,
            message: 'A valid bearer token is required.'
        });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        const configurationError = new Error('JWT_SECRET is not configured.');
        configurationError.status = 500;
        return next(configurationError);
    }

    let payload;
    try {
        payload = jwt.verify(bearerMatch[1], jwtSecret, {
            algorithms: ['HS256']
        });
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'A valid bearer token is required.'
        });
    }

    if (
        typeof payload !== 'object'
        || payload === null
        || typeof payload.sub !== 'string'
        || !/^[1-9]\d*$/.test(payload.sub)
    ) {
        return res.status(401).json({
            success: false,
            message: 'A valid bearer token is required.'
        });
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId)) {
        return res.status(401).json({
            success: false,
            message: 'A valid bearer token is required.'
        });
    }

    try {
        const user = await User.findByPk(userId, {
            attributes: ['id', 'fullName', 'email', 'phone', 'isActive', 'createdAt'],
            include: [{
                model: Role,
                as: 'roles',
                attributes: ['id', 'name'],
                through: { attributes: [] }
            }]
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Authenticated user no longer exists.'
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: 'This account is inactive.'
            });
        }

        req.user = toSafeUserProfile(user);
        return next();
    } catch (error) {
        return next(error);
    }
};

module.exports = authenticateToken;
