export interface IAuditedEntity {
    readonly createdAt?: Date;
    readonly createdByUserId?: string | null;
    readonly updatedAt?: Date;
    readonly updatedByUserId?: string | null;
}

export abstract class AuditedEntityBase implements IAuditedEntity {
    private readonly _createdAt?: Date;
    private readonly _createdByUserId?: string | null;
    private readonly _updatedAt?: Date;
    private readonly _updatedByUserId?: string | null;

    protected constructor(auditFields: IAuditedEntity) {
        this._createdAt = auditFields.createdAt
            ? new Date(auditFields.createdAt)
            : undefined;
        this._createdByUserId = auditFields.createdByUserId;
        this._updatedAt = auditFields.updatedAt
            ? new Date(auditFields.updatedAt)
            : undefined;
        this._updatedByUserId = auditFields.updatedByUserId;
    }

    public get createdAt(): Date | undefined {
        return this._createdAt ? new Date(this._createdAt) : this._createdAt;
    }

    public get createdByUserId(): string | null | undefined {
        return this._createdByUserId;
    }

    public get updatedAt(): Date | undefined {
        return this._updatedAt ? new Date(this._updatedAt) : this._updatedAt;
    }

    public get updatedByUserId(): string | null | undefined {
        return this._updatedByUserId;
    }
}
