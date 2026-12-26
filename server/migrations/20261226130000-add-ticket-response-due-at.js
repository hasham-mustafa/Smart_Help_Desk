'use strict';

const { QueryTypes } = require('sequelize');

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            'ALTER TABLE "tickets" ADD COLUMN IF NOT EXISTS "response_due_at" TIMESTAMP WITH TIME ZONE'
        );
        await queryInterface.sequelize.query(`
            DO $$
            BEGIN
                IF to_regclass('public.sla_policies') IS NOT NULL THEN
                    UPDATE "tickets" AS ticket
                    SET
                        "response_due_at" = COALESCE(
                            ticket."response_due_at",
                            ticket."created_at" + policy."response_time_minutes" * INTERVAL '1 minute'
                        ),
                        "resolution_due_at" = COALESCE(
                            ticket."resolution_due_at",
                            ticket."created_at" + policy."resolution_time_minutes" * INTERVAL '1 minute'
                        )
                    FROM "sla_policies" AS policy
                    WHERE policy."category_id" = ticket."category_id"
                      AND policy."priority"::text = ticket."priority"::text
                      AND policy."is_active" = true
                      AND (
                          ticket."response_due_at" IS NULL
                          OR ticket."resolution_due_at" IS NULL
                      );
                END IF;
            END
            $$;
        `);
    },

    async down(queryInterface) {
        const rows = await queryInterface.sequelize.query(
            'SELECT COUNT(*) AS count FROM "tickets" WHERE "response_due_at" IS NOT NULL',
            { type: QueryTypes.SELECT }
        );
        if (Number(rows[0].count) > 0) {
            throw new Error(
                'Cannot remove response_due_at while SLA deadline values are stored.'
            );
        }

        await queryInterface.sequelize.query(
            'ALTER TABLE "tickets" DROP COLUMN IF EXISTS "response_due_at"'
        );
    }
};
