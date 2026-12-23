const ticketService = require('../services/ticketService');
const {
    createTicketSchema,
    updateTicketSchema,
    assignmentSchema,
    statusSchema,
    commentSchema,
    ticketQuerySchema,
    ticketIdSchema,
    validate
} = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const getTicketId = (req) => validate(ticketIdSchema, req.params.id);

const createTicket = wrapAsync(async (req, res) => {
    const input = validate(createTicketSchema, req.body || {});
    const ticket = await ticketService.createTicket(req.user, input);
    return res.status(201).json({ success: true, ticket });
});

const listTickets = wrapAsync(async (req, res) => {
    const query = validate(ticketQuerySchema, req.query);
    const result = await ticketService.listTickets(req.user, query);
    return res.status(200).json({
        success: true,
        tickets: result.tickets,
        pagination: result.pagination
    });
});

const getTicket = wrapAsync(async (req, res) => {
    const ticket = await ticketService.getTicket(req.user, getTicketId(req));
    return res.status(200).json({ success: true, ticket });
});

const updateTicket = wrapAsync(async (req, res) => {
    const ticketId = getTicketId(req);
    const input = validate(updateTicketSchema, req.body || {});
    const ticket = await ticketService.updateTicket(req.user, ticketId, input);
    return res.status(200).json({ success: true, ticket });
});

const assignTicket = wrapAsync(async (req, res) => {
    const ticketId = getTicketId(req);
    const input = validate(assignmentSchema, req.body || {});
    const assignment = await ticketService.assignTicket(req.user, ticketId, input);
    return res.status(200).json({ success: true, assignment });
});

const updateTicketStatus = wrapAsync(async (req, res) => {
    const ticketId = getTicketId(req);
    const input = validate(statusSchema, req.body || {});
    const ticket = await ticketService.updateTicketStatus(req.user, ticketId, input.status);
    return res.status(200).json({ success: true, ticket });
});

const addTicketComment = wrapAsync(async (req, res) => {
    const ticketId = getTicketId(req);
    const input = validate(commentSchema, req.body || {});
    const comment = await ticketService.addComment(req.user, ticketId, input);
    return res.status(201).json({ success: true, comment });
});

const getTicketHistory = wrapAsync(async (req, res) => {
    const history = await ticketService.getTicketHistory(req.user, getTicketId(req));
    return res.status(200).json({ success: true, history });
});

module.exports = {
    createTicket,
    listTickets,
    getTicket,
    updateTicket,
    assignTicket,
    updateTicketStatus,
    addTicketComment,
    getTicketHistory
};
