const ticketSurveyService = require('../services/ticketSurveyService');
const { submitTicketSurveySchema } = require('../validators/ticketSurveyValidator');
const { ticketIdSchema, validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const submitTicketSurvey = wrapAsync(async (req, res) => {
    const ticketId = validate(ticketIdSchema, req.params.id);
    const input = validate(submitTicketSurveySchema, req.body || {});
    const survey = await ticketSurveyService.submitTicketSurvey(req.user, ticketId, input);
    return res.status(201).json({
        success: true,
        message: 'Ticket feedback submitted.',
        survey
    });
});

module.exports = {
    submitTicketSurvey
};
