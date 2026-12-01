import type { BetterAuthOptions } from "better-auth";
import { z } from "zod";
import { cultureTypes } from "../../../domain/culture-type";

export const userConfig = {
    fields: {
        image: "imageUrl",
        name: "firstName",
    },
    additionalFields: {
        imageDocumentId: {
            type: "string",
            input: true,
            required: false,
            validator: {
                input: z.uuid(),
            },
        },
        lastName: {
            type: "string",
            input: true,
            required: false,
        },
        uniqueIdentificationNumberHash: {
            type: "string",
            input: true,
            required: false,
        },
        culture: {
            type: "string",
            input: true,
            required: false,
            validator: {
                input: z.enum(cultureTypes),
            },
        },
        middleName: {
            type: "string",
            input: true,
            required: false,
        },
        workPosition: {
            type: "string",
            input: true,
            required: false,
        },
        phone: {
            type: "string",
            input: true,
            required: false,
        },
    },
} satisfies BetterAuthOptions["user"];
