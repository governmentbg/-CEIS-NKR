export const employeeStatus = {
    active: "active",
    blocked: "blocked",
} as const;

export type EmployeeStatus =
    (typeof employeeStatus)[keyof typeof employeeStatus];
