
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    const common = { timestamps: true, underscored: true };

    const AssetCategory = sequelize.define('AssetCategory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        type: {
            type: DataTypes.ENUM('Hardware', 'Software'),
            allowNull: false
        },
        description: DataTypes.TEXT
    }, { ...common, tableName: 'asset_categories' });

    const Asset = sequelize.define('Asset', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        assetTag: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        serialNumber: { type: DataTypes.STRING(150), unique: true },
        manufacturer: DataTypes.STRING(100),
        model: DataTypes.STRING(100),
        categoryId: { type: DataTypes.INTEGER, allowNull: false },
        status: {
            type: DataTypes.ENUM(
                'Purchased', 'In Use', 'Repair', 'Retired', 'Disposed'
            ),
            defaultValue: 'Purchased'
        },
        purchaseDate: DataTypes.DATEONLY,
        warrantyExpiry: DataTypes.DATEONLY,
        purchaseCost: DataTypes.DECIMAL(12, 2),
        qrCodeValue: { type: DataTypes.STRING(255), unique: true }
    }, {
        ...common,
        tableName: 'assets',
        indexes: [{ fields: ['status'] }]
    });

    const AssetAssignment = sequelize.define('AssetAssignment', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        assetId: { type: DataTypes.INTEGER, allowNull: false },
        userId: { type: DataTypes.INTEGER, allowNull: true },
        departmentId: { type: DataTypes.INTEGER, allowNull: true },
        assignedBy: { type: DataTypes.INTEGER, allowNull: false },
        assignedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        returnedAt: DataTypes.DATE
    }, { ...common, tableName: 'asset_assignments' });

    const AssetMaintenance = sequelize.define('AssetMaintenance', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        assetId: { type: DataTypes.INTEGER, allowNull: false },
        maintenanceType: {
            type: DataTypes.ENUM('Preventive', 'Repair'),
            allowNull: false
        },
        description: { type: DataTypes.TEXT, allowNull: false },
        maintenanceDate: { type: DataTypes.DATEONLY, allowNull: false },
        nextMaintenanceDate: DataTypes.DATEONLY,
        cost: DataTypes.DECIMAL(12, 2),
        performedBy: DataTypes.STRING(150)
    }, { ...common, tableName: 'asset_maintenances' });

    const AssetHistory = sequelize.define('AssetHistory', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        assetId: { type: DataTypes.INTEGER, allowNull: false },
        oldStatus: DataTypes.STRING(50),
        newStatus: { type: DataTypes.STRING(50), allowNull: false },
        changedBy: { type: DataTypes.INTEGER, allowNull: false },
        notes: DataTypes.TEXT
    }, { ...common, tableName: 'asset_histories' });

    const SoftwareLicense = sequelize.define('SoftwareLicense', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        softwareName: { type: DataTypes.STRING(150), allowNull: false },
        licenseKey: { type: DataTypes.STRING(255), allowNull: false, unique: true },
        totalSeats: { type: DataTypes.INTEGER, allowNull: false },
        expiryDate: DataTypes.DATEONLY,
        renewalCost: DataTypes.DECIMAL(12, 2),
        isActive: { type: DataTypes.BOOLEAN, defaultValue: true }
    }, { ...common, tableName: 'software_licenses' });

    const LicenseAllocation = sequelize.define('LicenseAllocation', {
        id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
        licenseId: { type: DataTypes.INTEGER, allowNull: false },
        userId: { type: DataTypes.INTEGER, allowNull: false },
        allocatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
        revokedAt: DataTypes.DATE
    }, { ...common, tableName: 'license_allocations' });

    return {
        AssetCategory, Asset, AssetAssignment, AssetMaintenance,
        AssetHistory, SoftwareLicense, LicenseAllocation
    };
};
