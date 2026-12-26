const fs = require('fs');
const path = require('path');
const { TicketAttachment, User } = require('../models');
const ticketService = require('./ticketService');

const uploadsRoot = path.resolve(__dirname, '..', 'uploads');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const parsePositiveId = (value, label) => {
    if (
        (typeof value !== 'number' && typeof value !== 'string')
        || (typeof value === 'string' && !/^\d+$/.test(value.trim()))
    ) {
        throw httpError(400, `A valid ${label} is required.`);
    }

    const id = Number(value);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw httpError(400, `A valid ${label} is required.`);
    }
    return id;
};

const formatAttachment = (attachment) => ({
    id: attachment.id,
    ticketId: attachment.ticketId,
    uploadedBy: attachment.uploadedBy,
    originalName: attachment.originalName,
    mimeType: attachment.mimeType,
    fileSize: attachment.fileSize,
    createdAt: attachment.createdAt,
    uploader: attachment.uploader
        ? {
            id: attachment.uploader.id,
            fullName: attachment.uploader.fullName
        }
        : undefined
});

const listAttachments = async (user, ticketIdInput) => {
    const ticketId = parsePositiveId(ticketIdInput, 'ticket ID');
    await ticketService.ensureTicketAccess(user, ticketId);

    const attachments = await TicketAttachment.findAll({
        where: { ticketId },
        attributes: [
            'id',
            'ticketId',
            'uploadedBy',
            'originalName',
            'mimeType',
            'fileSize',
            'createdAt'
        ],
        include: [{
            model: User,
            as: 'uploader',
            attributes: ['id', 'fullName']
        }],
        order: [['createdAt', 'DESC'], ['id', 'DESC']]
    });

    return attachments.map((attachment) => formatAttachment(attachment.get({ plain: true })));
};

const uploadAttachment = async (user, ticketIdInput, file) => {
    const ticketId = parsePositiveId(ticketIdInput, 'ticket ID');
    if (!file) {
        throw httpError(400, 'A file is required for upload.');
    }

    await ticketService.ensureTicketAccess(user, ticketId);

    const absoluteFilePath = path.resolve(file.path);
    const relativeFilePath = path.relative(uploadsRoot, absoluteFilePath)
        .split(path.sep)
        .join('/');
    if (relativeFilePath.startsWith('..') || path.isAbsolute(relativeFilePath)) {
        throw httpError(400, 'The uploaded file path is invalid.');
    }

    const originalName = path.basename(file.originalname || file.filename).slice(0, 255);
    const attachment = await TicketAttachment.create({
        ticketId,
        uploadedBy: user.id,
        originalName,
        storedName: path.basename(file.filename),
        filePath: relativeFilePath,
        mimeType: (file.mimetype || 'application/octet-stream').slice(0, 100),
        fileSize: file.size
    });

    const created = await TicketAttachment.findByPk(attachment.id, {
        attributes: [
            'id',
            'ticketId',
            'uploadedBy',
            'originalName',
            'mimeType',
            'fileSize',
            'createdAt'
        ],
        include: [{
            model: User,
            as: 'uploader',
            attributes: ['id', 'fullName']
        }]
    });

    return formatAttachment(created.get({ plain: true }));
};

const getAttachmentDownload = async (user, ticketIdInput, attachmentIdInput) => {
    const ticketId = parsePositiveId(ticketIdInput, 'ticket ID');
    const attachmentId = parsePositiveId(attachmentIdInput, 'attachment ID');
    await ticketService.ensureTicketAccess(user, ticketId);

    const attachment = await TicketAttachment.findOne({
        where: { id: attachmentId, ticketId }
    });
    if (!attachment) {
        throw httpError(404, 'Ticket attachment not found.');
    }

    const absoluteFilePath = path.resolve(uploadsRoot, attachment.filePath);
    if (
        !absoluteFilePath.startsWith(`${uploadsRoot}${path.sep}`)
        || !fs.existsSync(absoluteFilePath)
    ) {
        throw httpError(404, 'Attachment file is unavailable.');
    }

    return {
        absoluteFilePath,
        originalName: attachment.originalName
    };
};

module.exports = {
    listAttachments,
    uploadAttachment,
    getAttachmentDownload,
    uploadsRoot
};
