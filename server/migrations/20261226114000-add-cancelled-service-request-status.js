'use strict';

const { QueryTypes } = require('sequelize');

const enumType = 'enum_service_requests_status';

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            `ALTER TYPE "${enumType}" ADD VALUE IF NOT EXISTS 'Cancelled'`
        );
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            const rows = await queryInterface.sequelize.query(
                `SELECT COUNT(*) AS count
                FROM "service_requests"
                WHERE "status" = 'Cancelled'`,
                {
                    transaction,
                    type: QueryTypes.SELECT
                }
            );

            if (Number(rows[0].count) > 0) {
                throw new Error(
                    'Cannot remove the Cancelled status while cancelled requests exist.'
                );
            }

            await queryInterface.sequelize.query(
                `CREATE TYPE "${enumType}_without_cancelled" AS ENUM (
                    'Pending', 'Approved', 'Rejected', 'Fulfilled'
                )`,
                { transaction }
            );
            await queryInterface.sequelize.query(
                `ALTER TABLE "service_requests"
                    ALTER COLUMN "status" DROP DEFAULT,
                    ALTER COLUMN "status" TYPE "${enumType}_without_cancelled"
                    USING "status"::text::"${enumType}_without_cancelled"`,
                { transaction }
            );
            await queryInterface.sequelize.query(
                `ALTER TABLE "service_requests"
                    ALTER COLUMN "status"
                    SET DEFAULT 'Pending'::"${enumType}_without_cancelled"`,
                { transaction }
            );
            await queryInterface.sequelize.query(
                `DROP TYPE "${enumType}"`,
                { transaction }
            );
            await queryInterface.sequelize.query(
                `ALTER TYPE "${enumType}_without_cancelled" RENAME TO "${enumType}"`,
                { transaction }
            );
        });
    }
};
