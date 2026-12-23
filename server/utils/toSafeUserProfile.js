const toSafeUserProfile = (user) => ({
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    isActive: user.isActive,
    createdAt: user.createdAt,
    roles: user.roles.map((role) => ({
        id: role.id,
        name: role.name
    }))
});

module.exports = toSafeUserProfile;
