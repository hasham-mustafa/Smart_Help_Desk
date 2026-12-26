const supportTeamService = require('../services/supportTeamService');
const { supportTeamQuerySchema } = require('../validators/supportTeamValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getSupportTeams = wrapAsync(async (req, res) => {
    const query = validate(supportTeamQuerySchema, req.query);
    const teams = await supportTeamService.getSupportTeams(req.user, query);
    return res.status(200).json({
        success: true,
        teams
    });
});

module.exports = {
    getSupportTeams
};
