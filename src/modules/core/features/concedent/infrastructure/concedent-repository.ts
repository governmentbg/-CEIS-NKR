import "server-only";

import {
    deserializeNameHistory,
    serializeNameHistory,
    toChronologicalOrder,
} from "@/building-blocks/domain/name-history";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { Concedent } from "../domain/concedent";
import { ConcedentContactDetails } from "../domain/concedent-contact-details";

export const concedentRepository = {
    async create(concedent: Concedent): Promise<Concedent> {
        const row = await getDatabaseClient().concedent.create({
            data: {
                id: concedent.id,
                organizationId: concedent.organizationId,
                concedentType: concedent.concedentType,
                organizationName: concedent.organizationName,
                concedentName: concedent.concedentName,
                nameHistory: serializeNameHistory(
                    toChronologicalOrder(concedent.nameHistory),
                ),
            } satisfies OmitAuditFields<Prisma.ConcedentUncheckedCreateInput> as Prisma.ConcedentUncheckedCreateInput,
        });

        return new Concedent({
            ...row,
            nameHistory: deserializeNameHistory(row.nameHistory),
        });
    },

    async createContactDetails(
        contactDetails: ConcedentContactDetails,
    ): Promise<void> {
        await getDatabaseClient().concedentContactDetails.create({
            data: {
                id: contactDetails.id,
                concedentId: contactDetails.concedentId,
                type: contactDetails.type,
                districtId: contactDetails.districtId,
                municipalityId: contactDetails.municipalityId,
                settlementId: contactDetails.settlementId,
                nutsCode: contactDetails.nutsCode,
                postCode: contactDetails.postCode,
                address: contactDetails.address,
                email: contactDetails.email,
                websiteUrl: contactDetails.websiteUrl,
                phoneNumber: contactDetails.phoneNumber,
                faxNumber: contactDetails.faxNumber,
                serviceName: contactDetails.serviceName,
            } satisfies OmitAuditFields<Prisma.ConcedentContactDetailsUncheckedCreateInput> as Prisma.ConcedentContactDetailsUncheckedCreateInput,
        });
    },

    async findById(concedentId: string): Promise<Concedent | null> {
        const row = await getDatabaseClient().concedent.findUnique({
            where: {
                id: concedentId,
            },
        });

        return row
            ? new Concedent({
                  ...row,
                  nameHistory: deserializeNameHistory(row.nameHistory),
              })
            : null;
    },

    async findByOrganizationId(
        organizationId: string,
    ): Promise<Concedent | null> {
        const row = await getDatabaseClient().concedent.findUnique({
            where: {
                organizationId,
            },
        });

        return row
            ? new Concedent({
                  ...row,
                  nameHistory: deserializeNameHistory(row.nameHistory),
              })
            : null;
    },

    async findContactDetails(
        concedentId: string,
    ): Promise<ConcedentContactDetails[]> {
        const rows = await getDatabaseClient().concedentContactDetails.findMany(
            {
                where: {
                    concedentId,
                },
            },
        );

        return rows.map((row) => new ConcedentContactDetails(row));
    },

    async update(concedent: Concedent): Promise<Concedent> {
        const row = await getDatabaseClient().concedent.update({
            data: {
                concedentType: concedent.concedentType,
                organizationName: concedent.organizationName,
                concedentName: concedent.concedentName,
                nameHistory: serializeNameHistory(
                    toChronologicalOrder(concedent.nameHistory),
                ),
            },
            where: {
                id: concedent.id,
            },
        });

        return new Concedent({
            ...row,
            nameHistory: deserializeNameHistory(row.nameHistory),
        });
    },

    async updateContactDetails(
        contactDetails: ConcedentContactDetails,
    ): Promise<void> {
        await getDatabaseClient().concedentContactDetails.update({
            data: {
                districtId: contactDetails.districtId,
                municipalityId: contactDetails.municipalityId,
                settlementId: contactDetails.settlementId,
                nutsCode: contactDetails.nutsCode,
                postCode: contactDetails.postCode,
                address: contactDetails.address,
                email: contactDetails.email,
                websiteUrl: contactDetails.websiteUrl,
                phoneNumber: contactDetails.phoneNumber,
                faxNumber: contactDetails.faxNumber,
                serviceName: contactDetails.serviceName,
            } satisfies OmitAuditFields<Prisma.ConcedentContactDetailsUncheckedUpdateInput> as Prisma.ConcedentContactDetailsUncheckedUpdateInput,
            where: {
                id: contactDetails.id,
            },
        });
    },
};
