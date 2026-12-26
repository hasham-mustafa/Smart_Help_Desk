const Joi = require('joi');

const chatMessageSchema = Joi.object({
    message: Joi.string().trim().min(1).max(1000).required()
}).unknown(false);

module.exports = {
    chatMessageSchema
};
