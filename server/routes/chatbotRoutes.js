const express = require('express');
const chatbotController = require('../controllers/chatbotController');
const authenticateToken = require('../middlewares/authMiddleware');
const { validate } = require('../validators/ticketValidators');
const { chatMessageSchema } = require('../validators/chatbotValidator');

const router = express.Router();

const validateRequest = (schema, getInput, assignBody = false) => (req, res, next) => {
    try {
        const value = validate(schema, getInput(req));
        if (assignBody) {
            req.body = value;
        }
        return next();
    } catch (error) {
        return next(error);
    }
};

router.use(authenticateToken);

router.post(
    '/message',
    validateRequest(chatMessageSchema, (req) => req.body || {}, true),
    chatbotController.sendMessage
);

module.exports = router;
