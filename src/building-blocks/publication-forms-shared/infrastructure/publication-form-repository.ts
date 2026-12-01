import "server-only";

import { Prisma } from "@/generated/prisma/client";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "../../infrastructure/database";
import { PublicationForm } from "../domain/publication-form";
import type { PublicationFormAnswers } from "../domain/publication-form-answers";

type PublicationFormRow = Prisma.PublicationFormGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: PublicationFormRow): PublicationForm {
    return new PublicationForm({
        ...row,
        answers: row.answers as unknown as PublicationFormAnswers,
    });
}

export const publicationFormRepository = {
    async create(form: PublicationForm): Promise<PublicationForm> {
        const row = await getDatabaseClient().publicationForm.create({
            data: {
                id: form.id,
                formKey: form.formKey,
                kind: form.kind,
                providerVersion: form.providerVersion,
                status: form.status,
                answers: form.answers as unknown as Prisma.InputJsonValue,
                exportedDocumentId: form.exportedDocumentId,
                correctedNoticeVersionIdentifier:
                    form.correctedNoticeVersionIdentifier,
            } satisfies OmitAuditFields<Prisma.PublicationFormUncheckedCreateInput> as Prisma.PublicationFormUncheckedCreateInput,
        });

        return toDomain(row);
    },

    async update(form: PublicationForm): Promise<PublicationForm> {
        const row = await getDatabaseClient().publicationForm.update({
            data: {
                status: form.status,
                providerVersion: form.providerVersion,
                answers: form.answers as unknown as Prisma.InputJsonValue,
            },
            where: { id: form.id },
        });

        return toDomain(row);
    },

    // Optimistic write for flows that recompute answers outside a lock: the
    // loaded updatedAt is the concurrency token, so a form changed since it
    // was read is left untouched and null is returned instead.
    async updateIfUnchanged(
        form: PublicationForm,
    ): Promise<PublicationForm | null> {
        if (!form.updatedAt) {
            throw new Error(
                "An optimistic publication form update requires an entity loaded from the database.",
            );
        }

        try {
            const row = await getDatabaseClient().publicationForm.update({
                data: {
                    status: form.status,
                    providerVersion: form.providerVersion,
                    answers: form.answers as unknown as Prisma.InputJsonValue,
                    exportedDocumentId: form.exportedDocumentId,
                },
                where: { id: form.id, updatedAt: form.updatedAt },
            });

            return toDomain(row);
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === "P2025"
            ) {
                return null;
            }

            throw error;
        }
    },

    async findById(id: string): Promise<PublicationForm | null> {
        const row = await getDatabaseClient().publicationForm.findUnique({
            where: { id },
        });

        return row ? toDomain(row) : null;
    },

    // Takes the row's lock for the caller's transaction, so a decision gated
    // on the form's status cannot be overtaken by a concurrent validate or
    // submit: both write the row and wait for the lock holder's commit.
    async lockById(id: string): Promise<void> {
        await getDatabaseClient().$queryRaw`
            SELECT "id" FROM "publication_form" WHERE "id" = ${id}::uuid FOR UPDATE
        `;
    },

    async delete(id: string): Promise<void> {
        await getDatabaseClient().publicationForm.delete({ where: { id } });
    },
};
