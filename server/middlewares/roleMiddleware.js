const roleMiddleware = (...requiredRoles) => {
    if (
        requiredRoles.length === 0
        || requiredRoles.some((role) => typeof role !== 'string' || role.trim() === '')
    ) {
        throw new TypeError('At least one valid role name is required.');
    }

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication is required.'
            });
        }

        const userRoles = req.user.roles.map((role) => role.name);
        const hasRequiredRole = requiredRoles.some((role) => userRoles.includes(role));

        if (!hasRequiredRole) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to access this resource.'
            });
        }

        return next();
    };
};

module.exports = roleMiddleware;
