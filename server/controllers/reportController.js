const reportService = require('../services/reportService');
const ticketSurveyService = require('../services/ticketSurveyService');
const {
    ticketAgingQuerySchema,
    slaComplianceQuerySchema,
    recurringFailuresQuerySchema,
    technicianProductivityQuerySchema
} = require('../validators/reportValidator');
const { satisfactionSummaryQuerySchema } = require('../validators/ticketSurveyValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const sendCsv = (res, filename, headers, rows) => res
    .status(200)
    .type('text/csv')
    .attachment(filename)
    .send(reportService.toCsv(headers, rows));

const getTechnicianProductivity = wrapAsync(async (req, res) => {
    const query = validate(technicianProductivityQuerySchema, req.query);
    const report = await reportService.getTechnicianProductivity(req.user, query);
    return res.status(200).json({ success: true, report });
});

const getTicketAging = wrapAsync(async (req, res) => {
    const query = validate(ticketAgingQuerySchema, req.query);
    const report = await reportService.getTicketAging(req.user, query);
    if (query.format === 'csv') {
        const headers = [
            'Ticket number',
            'Title',
            'Status',
            'Priority',
            'Created at',
            'Age in minutes',
            'Age in days',
            'Older than threshold',
            'Technician',
            'Team'
        ];
        return sendCsv(res, 'ticket-aging.csv', headers, report.tickets.map((ticket) => {
            const assignment = ticket.assignments?.find((item) => !item.unassignedAt);
            return [
                ticket.ticketNumber,
                ticket.title,
                ticket.status,
                ticket.priority,
                ticket.createdAt,
                ticket.ageMinutes,
                ticket.ageDays,
                ticket.isOlderThanThreshold,
                assignment?.technician?.fullName,
                assignment?.team?.name
            ];
        }));
    }
    return res.status(200).json({ success: true, report });
});

const getSlaCompliance = wrapAsync(async (req, res) => {
    const query = validate(slaComplianceQuerySchema, req.query);
    const report = await reportService.getSlaCompliance(req.user, query);
    if (query.format === 'csv') {
        return sendCsv(res, 'sla-compliance.csv', [
            'Milestone',
            'Met',
            'Missed',
            'Pending',
            'Compliance percentage'
        ], [
            ['Response', report.response.met, report.response.missed, report.response.pending, report.response.compliancePercent],
            ['Resolution', report.resolution.met, report.resolution.missed, report.resolution.pending, report.resolution.compliancePercent]
        ]);
    }
    return res.status(200).json({ success: true, report });
});

const getRecurringFailures = wrapAsync(async (req, res) => {
    const query = validate(recurringFailuresQuerySchema, req.query);
    const report = await reportService.getRecurringFailures(req.user, query);
    return res.status(200).json({ success: true, report });
});

const getSatisfactionSummary = wrapAsync(async (req, res) => {
    const query = validate(satisfactionSummaryQuerySchema, req.query);
    const summary = await ticketSurveyService.getSatisfactionSummary(req.user, query);
    return res.status(200).json({ success: true, report: summary });
});

module.exports = {
    getTechnicianProductivity,
    getTicketAging,
    getSlaCompliance,
    getRecurringFailures,
    getSatisfactionSummary
};
