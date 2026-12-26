const Joi = require('joi');

const attachmentIdSchema = Joi.number().integer().positive().required();

module.exports = {
    attachmentIdSchema
};
