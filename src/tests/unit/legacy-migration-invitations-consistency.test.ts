import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationType } from "../../building-blocks/domain/organization-type";
import { roleNamesByOrganizationType } from "../../building-blocks/infrastructure/authorization/permissions";
import {
    queueCurrentUserIdEnvelopeKey,
    queuePayloadEnvelopeKey,
} from "../../building-blocks/infrastructure/queues/queue-client";
import { queues } from "../../building-blocks/infrastructure/queues/queues";
import { InvitationCreatedEvent } from "../../modules/core/features/organization/domain/domain-events";
import { Invitation } from "../../modules/core/features/organization/domain/invitation";
import { expectSuccessResult } from "../default-assertions";

// The legacy-migration invitations template writes invitation rows and their
// pg-boss jobs in plain SQL, outside the application. Renaming the event, the
// queue, an envelope key or a role, changing the expiry, or upgrading pg-boss
// must fail here rather than at the cutover
// (docs/adr/migration/migration-0004-legacy-migration-invitations.md).

const template = readFileSync(
    "scripts/legacy-migration/pre-cutover/invitations.template.sql",
    "utf8",
);
const dayInMilliseconds = 24 * 60 * 60 * 1000;

afterEach(() => {
    vi.useRealTimers();
});

describe("legacy-migration invitations template", () => {
    describe("success", () => {
        it("queues the invitation-created event in the envelope the queue client reads", () => {
            // Arrange
            const invitationId = "11111111-1111-7111-8111-111111111111";
            const event = InvitationCreatedEvent.create({ invitationId });
            const [payloadKey] = Object.keys(event.payload);

            // Act
            const envelope = [
                `'${queueCurrentUserIdEnvelopeKey}', legacy_migration.actor_id()`,
                `'${queuePayloadEnvelopeKey}', jsonb_build_object(`,
                `'type', '${event.type}'`,
                `'payload', jsonb_build_object('${payloadKey}', inserted_invitation.id)`,
            ];

            // Assert
            for (const fragment of envelope) {
                expect(template).toContain(fragment);
            }
        });

        it("inserts the jobs into the domain-events queue", () => {
            // Arrange
            const queueName = queues.domainEvents;

            // Act
            const queueJoin = `JOIN pgboss.queue ON queue.name = '${queueName}'`;

            // Assert
            expect(template).toContain(queueJoin);
        });

        it("expires the invitations when the domain does", () => {
            // Arrange
            const now = new Date("2026-10-21T10:00:00.000Z");
            vi.useFakeTimers({ now });

            // Act
            const result = Invitation.create({
                email: "officer@example.com",
                inviterId: "22222222-2222-7222-8222-222222222222",
                organizationId: "33333333-3333-7333-8333-333333333333",
                role: null,
            });

            // Assert
            expectSuccessResult(result);
            const expiryInDays =
                (result.value.invitation.expiresAt.getTime() - now.getTime()) /
                dayInMilliseconds;
            expect(template).toContain(
                `now() + interval '${expiryInDays} days'`,
            );
        });

        it("grants every concedent role, as creating a concedent does", () => {
            // Arrange
            const concedentRoles = Object.values(
                roleNamesByOrganizationType[OrganizationType.Concedent],
            ).join(",");

            // Act
            const roleLiteral = `'${concedentRoles}',`;

            // Assert
            expect(template).toContain(roleLiteral);
        });

        it("guards on the pg-boss schema version of the installed pg-boss", () => {
            // Arrange
            const installedSchemaVersion: number = JSON.parse(
                readFileSync("node_modules/pg-boss/package.json", "utf8"),
            ).pgboss.schema;

            // Act
            const versionGuard = `expected_pgboss_version CONSTANT integer := ${installedSchemaVersion};`;

            // Assert
            expect(template).toContain(versionGuard);
        });
    });
});
