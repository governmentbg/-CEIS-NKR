type AuditFieldNames = "createdByUserId" | "updatedByUserId";

export type OmitAuditFields<T> = Omit<T, AuditFieldNames>;
