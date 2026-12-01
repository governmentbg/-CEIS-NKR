import { z } from "zod";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import {
    type EmployeeStatus,
    employeeStatus,
} from "@/building-blocks/domain/employee-status";

export const invalidUpdateEmployeeStatusKeyword =
    str.core.employees.errors.notFound;

export const updateEmployeeStatusSchema = z.object({
    employeeId: uuIdSchema,
    newStatus: z.enum(
        Object.values(employeeStatus) as [EmployeeStatus, ...EmployeeStatus[]],
    ),
});

export type UpdateEmployeeStatusInput = z.output<
    typeof updateEmployeeStatusSchema
>;
