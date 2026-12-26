'use strict';

const { QueryTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.sequelize.query(`
                ALTER TABLE "users"
                ADD COLUMN IF NOT EXISTS "registration_status"
                VARCHAR(20) NOT NULL DEFAULT 'Approved'
            `, { transaction });

            await queryInterface.sequelize.query(`
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'users_registration_status_check'
                          AND conrelid = to_regclass('public.users')
                    ) THEN
                        ALTER TABLE "users"
                        ADD CONSTRAINT "users_registration_status_check"
                        CHECK ("registration_status" IN ('Pending', 'Approved'));
                    END IF;
                END;
                $$;
            `, { transaction });
        });
    },

    async down(queryInterface) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            const rows = await queryInterface.sequelize.query(
                `SELECT COUNT(*) AS count
                FROM "users"
                WHERE "registration_status" = 'Pending'`,
                {
                    transaction,
                    type: QueryTypes.SELECT
                }
            );

            if (Number(rows[0].count) > 0) {
                throw new Error(
                    'Cannot remove registration_status while accounts are awaiting approval.'
                );
            }

            await queryInterface.sequelize.query(
                'ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_registration_status_check"',
                { transaction }
            );
            await queryInterface.sequelize.query(
                'ALTER TABLE "users" DROP COLUMN IF EXISTS "registration_status"',
                { transaction }
            );
        });
    }
};
