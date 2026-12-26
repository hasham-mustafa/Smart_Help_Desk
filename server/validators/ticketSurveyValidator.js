const Joi = require('joi');

const submitTicketSurveySchema = Joi.object({
    rating: Joi.number().integer().min(1).max(5).required(),
    feedback: Joi.string().trim().max(5000).allow('', null)
}).unknown(false);

const satisfactionSummaryQuerySchema = Joi.object({
    startDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
    endDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/)
}).unknown(false);

module.exports = {
    submitTicketSurveySchema,
    satisfactionSummaryQuerySchema
};
