import type { OrganizationOptions } from "better-auth/plugins";
import {
    authorizationAccessControl,
    authorizationRoles,
} from "../../authorization/permissions";

export const organizationPluginConfig = {
    ac: authorizationAccessControl,
    roles: authorizationRoles,
    schema: {
        organization: {
            additionalFields: {
                organizationType: {
                    type: "string",
                    input: true,
                    required: true,
                },
                createdByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
                updatedAt: {
                    type: "date",
                    input: false,
                    required: false,
                },
                updatedByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
            },
        },
        member: {
            modelName: "employee",
            additionalFields: {
                createdByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
                updatedAt: {
                    type: "date",
                    input: false,
                    required: false,
                },
                updatedByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
            },
        },
        invitation: {
            additionalFields: {
                createdByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
                updatedAt: {
                    type: "date",
                    input: false,
                    required: false,
                },
                updatedByUserId: {
                    type: "string",
                    input: false,
                    required: false,
                },
            },
        },
    },
} satisfies OrganizationOptions;
