const fs = require('fs');
const path = require('path');
const { randomBytes } = require('crypto');
const multer = require('multer');

const uploadsRoot = path.resolve(__dirname, '..', 'uploads');
const ticketUploadDirectory = path.join(uploadsRoot, 'tickets');
fs.mkdirSync(ticketUploadDirectory, { recursive: true });

const allowedMimeTypes = new Set([
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed'
]);

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        fs.mkdirSync(ticketUploadDirectory, { recursive: true });
        callback(null, ticketUploadDirectory);
    },
    filename: (req, file, callback) => {
        const rawExtension = path.extname(file.originalname || '').toLowerCase();
        const extension = /^\.[a-z0-9]{1,10}$/.test(rawExtension) ? rawExtension : '';
        callback(null, `${Date.now()}-${randomBytes(10).toString('hex')}${extension}`);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, callback) => {
        if (!allowedMimeTypes.has(file.mimetype)) {
            const error = new Error('Unsupported file type.');
            error.status = 400;
            callback(error);
            return;
        }
        callback(null, true);
    }
}).single('file');

const ticketAttachmentUpload = (req, res, next) => upload(req, res, (error) => {
    if (!error) {
        next();
        return;
    }

    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            error.message = 'Attachment cannot exceed 10 MB.';
        } else if (error.code === 'LIMIT_FILE_COUNT') {
            error.message = 'Only one attachment can be uploaded at a time.';
        } else {
            error.message = 'The attachment upload is invalid.';
        }
        error.status = 400;
    } else if (!Number.isInteger(error.status)) {
        error.status = 400;
    }

    next(error);
});

module.exports = ticketAttachmentUpload;
