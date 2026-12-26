const chatbotService = require('../services/chatbotService');
const { chatMessageSchema } = require('../validators/chatbotValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const sendMessage = wrapAsync(async (req, res) => {
    const input = validate(chatMessageSchema, req.body || {});
    const result = await chatbotService.sendMessage(req.user, input.message);
    return res.status(200).json({
        success: true,
        reply: result.reply,
        fallback: result.fallback,
        matchedRule: result.matchedRule,
        suggestedArticles: result.suggestedArticles,
        sessionId: result.sessionId
    });
});

module.exports = {
    sendMessage
};
