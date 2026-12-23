const express = require('express');
const ticketController = require('../controllers/ticketController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.post('/', roleMiddleware('Employee'), ticketController.createTicket);
router.get('/', ticketController.listTickets);
router.get('/:id', ticketController.getTicket);
router.patch('/:id', ticketController.updateTicket);
router.patch(
    '/:id/assign',
    roleMiddleware('Team Lead', 'Admin'),
    ticketController.assignTicket
);
router.patch('/:id/status', ticketController.updateTicketStatus);
router.post('/:id/comments', ticketController.addTicketComment);
router.get('/:id/history', ticketController.getTicketHistory);

module.exports = router;
