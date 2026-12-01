import { z } from "zod";

import {
    rolesSchema,
    uuIdSchema,
} from "@/building-blocks/application/validation";

export const updateEmployeeRolesSchema = z.object({
    employeeId: uuIdSchema,
    roles: rolesSchema,
});

export type UpdateEmployeeRolesInput = z.output<
    typeof updateEmployeeRolesSchema
>;
