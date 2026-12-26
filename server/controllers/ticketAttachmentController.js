const fs = require('fs');
const ticketAttachmentService = require('../services/ticketAttachmentService');
const { attachmentIdSchema } = require('../validators/ticketAttachmentValidator');
const { validate } = require('../validators/ticketValidators');

const wrapAsync = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res)).catch(next);
};

const removeUploadedFile = async (file) => {
    if (!file || !file.path) {
        return;
    }
    try {
        await fs.promises.unlink(file.path);
    } catch (error) {
        return;
    }
};

const listAttachments = wrapAsync(async (req, res) => {
    const attachments = await ticketAttachmentService.listAttachments(req.user, req.params.id);
    return res.status(200).json({
        success: true,
        attachments
    });
});

const uploadAttachment = wrapAsync(async (req, res) => {
    try {
        const attachment = await ticketAttachmentService.uploadAttachment(
            req.user,
            req.params.id,
            req.file
        );
        return res.status(201).json({
            success: true,
            attachment
        });
    } catch (error) {
        await removeUploadedFile(req.file);
        throw error;
    }
});

const downloadAttachment = wrapAsync(async (req, res) => {
    const attachmentId = validate(attachmentIdSchema, req.params.attachmentId);
    const download = await ticketAttachmentService.getAttachmentDownload(
        req.user,
        req.params.id,
        attachmentId
    );

    return res.download(download.absoluteFilePath, download.originalName);
});

module.exports = {
    listAttachments,
    uploadAttachment,
    downloadAttachment
};
