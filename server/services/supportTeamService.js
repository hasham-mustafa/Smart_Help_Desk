const { Op } = require('sequelize');
const { Role, SupportTeam, TeamMember, User } = require('../models');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const userHasRole = (user, roleName) => Array.isArray(user && user.roles)
    && user.roles.some((role) => role.name === roleName);

const getSupportTeams = async (user, query = {}) => {
    const isAdmin = userHasRole(user, 'Admin');
    const isTeamLead = userHasRole(user, 'Team Lead');
    if (!isAdmin && !isTeamLead) {
        throw httpError(403, 'You do not have permission to view support teams.');
    }

    const allowedFields = ['includeInactive'];
    if (Object.keys(query).some((field) => !allowedFields.includes(field))) {
        throw httpError(400, 'Support team filters contain unsupported fields.');
    }

    let includeInactive = false;
    if (query.includeInactive !== undefined) {
        if (typeof query.includeInactive === 'boolean') {
            includeInactive = query.includeInactive;
        } else if (query.includeInactive === 'true') {
            includeInactive = true;
        } else if (query.includeInactive === 'false') {
            includeInactive = false;
        } else {
            throw httpError(400, 'includeInactive must be a boolean.');
        }
    }
    if (includeInactive && !isAdmin) {
        throw httpError(403, 'Only admins can view inactive support teams.');
    }

    const where = includeInactive ? {} : { isActive: true };
    if (!isAdmin) {
        const memberships = await TeamMember.findAll({
            where: { userId: user.id },
            attributes: ['teamId'],
            raw: true
        });
        const teamIds = [...new Set(memberships.map((membership) => membership.teamId))];
        if (teamIds.length === 0) {
            return [];
        }
        where.id = { [Op.in]: teamIds };
    }

    const teams = await SupportTeam.findAll({
        where,
        attributes: ['id', 'name', 'description', 'isActive', 'createdAt'],
        include: [{
            model: User,
            as: 'members',
            attributes: ['id', 'fullName', 'email', 'isActive'],
            through: { attributes: ['joinedAt'] },
            include: [{
                model: Role,
                as: 'roles',
                attributes: ['name'],
                through: { attributes: [] }
            }]
        }],
        order: [['name', 'ASC'], ['id', 'ASC']]
    });

    return teams.map((team) => {
        const plain = team.get({ plain: true });
        plain.members = (plain.members || []).map((member) => ({
            id: member.id,
            fullName: member.fullName,
            email: member.email,
            isActive: member.isActive,
            joinedAt: member.TeamMember ? member.TeamMember.joinedAt : null,
            roles: (member.roles || []).map((role) => role.name)
        }));
        plain.memberCount = plain.members.length;
        return plain;
    });
};

module.exports = {
    getSupportTeams
};
