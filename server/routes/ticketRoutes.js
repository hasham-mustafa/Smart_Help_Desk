const express = require('express');
const ticketController = require('../controllers/ticketController');
const ticketAttachmentController = require('../controllers/ticketAttachmentController');
const authenticateToken = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const ticketAttachmentUpload = require('../middlewares/ticketAttachmentUpload');
const ticketSurveyController = require('../controllers/ticketSurveyController');

const router = express.Router();

router.use(authenticateToken);

router.post('/', roleMiddleware('Employee'), ticketController.createTicket);
router.post('/:id/survey', roleMiddleware('Employee'), ticketSurveyController.submitTicketSurvey);
router.get('/', ticketController.listTickets);
router.get('/:id/attachments', ticketAttachmentController.listAttachments);
router.post('/:id/attachments', ticketAttachmentUpload, ticketAttachmentController.uploadAttachment);
router.get(
    '/:id/attachments/:attachmentId/download',
    ticketAttachmentController.downloadAttachment
);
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
