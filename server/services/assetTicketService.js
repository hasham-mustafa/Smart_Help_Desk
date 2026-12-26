const { Asset, AssetCategory } = require('../models');
const ticketService = require('./ticketService');

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getPositiveId = (value, label) => {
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

const findSafeAsset = async (assetId) => Asset.findByPk(assetId, {
    attributes: ['id', 'assetTag', 'name', 'status', 'categoryId'],
    include: [{
        model: AssetCategory,
        as: 'category',
        attributes: ['id', 'name', 'type']
    }]
});

const linkAssetToTicket = async (user, ticketId, assetId) => {
    const id = getPositiveId(ticketId, 'ticket ID');
    const linkedAssetId = getPositiveId(assetId, 'asset ID');

    const ticket = await ticketService.getTicket(user, id);
    if (ticket.assetId != null) {
        throw httpError(409, 'This ticket already has an asset linked.');
    }

    const asset = await findSafeAsset(linkedAssetId);
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }

    await ticketService.updateTicket(user, id, { assetId: linkedAssetId });

    return {
        ticketId: id,
        asset: asset.get({ plain: true })
    };
};

const getAssetsForTicket = async (user, ticketId) => {
    const id = getPositiveId(ticketId, 'ticket ID');
    const ticket = await ticketService.getTicket(user, id);

    if (ticket.assetId == null) {
        return [];
    }

    const asset = await findSafeAsset(ticket.assetId);
    if (!asset) {
        throw httpError(404, 'The asset linked to this ticket no longer exists.');
    }

    return [asset.get({ plain: true })];
};

const getTicketsForAsset = async (user, assetId) => {
    const id = getPositiveId(assetId, 'asset ID');
    const asset = await Asset.findByPk(id, { attributes: ['id'] });
    if (!asset) {
        throw httpError(404, 'Asset not found.');
    }

    const tickets = [];
    let page = 1;
    let totalPages;

    do {
        const result = await ticketService.listTickets(user, { page, limit: 100 });
        tickets.push(...result.tickets.filter((ticket) => ticket.assetId === id));
        totalPages = result.pagination.totalPages;
        page += 1;
    } while (page <= totalPages);

    return tickets;
};

module.exports = {
    linkAssetToTicket,
    getAssetsForTicket,
    getTicketsForAsset
};
