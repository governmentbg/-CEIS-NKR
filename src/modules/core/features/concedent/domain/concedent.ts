import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { ConcedentCreatedEvent, ConcedentUpdatedEvent } from "./domain-events";

export const ConcedentNameMaxLength = StringType.Text100;

export interface NameHistoryEntry {
    readonly oldName: string;
    readonly fromDate: Date;
    readonly toDate: Date;
}

export interface ConcedentProps extends IAuditedEntity {
    readonly id: string;
    readonly organizationId: string;
    readonly concedentType: ConcedentType;
    readonly organizationName: string;
    readonly concedentName: string;
    readonly nameHistory: readonly NameHistoryEntry[];
}

export interface CreateConcedentInput {
    readonly organizationId: string;
    readonly concedentType: string;
    readonly organizationName: string;
    readonly concedentName: string;
    readonly invitationEmail: string;
}

export interface CreateConcedentResult {
    readonly concedent: Concedent;
    readonly domainEvents: readonly ConcedentCreatedEvent[];
}

export interface UpdateConcedentResult {
    readonly domainEvents: readonly ConcedentUpdatedEvent[];
}

export class Concedent extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _organizationId: string;
    private readonly _concedentType: ConcedentType;
    private _organizationName: string;
    private _concedentName: string;
    private readonly _nameHistory: NameHistoryEntry[];

    // Reserved for reconstituting a persisted row inside the repository
    // (`new Concedent(row)`); it accepts the persisted shape verbatim, so no
    // field-by-field mapping is required. Application code must never call this
    // directly — create new entities through `Concedent.create`.
    public constructor(props: ConcedentProps) {
        super(props);
        this._id = props.id;
        this._organizationId = props.organizationId;
        this._concedentType = props.concedentType;
        this._organizationName = props.organizationName;
        this._concedentName = props.concedentName;
        this._nameHistory = [...props.nameHistory];
    }

    public get id(): string {
        return this._id;
    }

    public get organizationId(): string {
        return this._organizationId;
    }

    public get concedentType(): ConcedentType {
        return this._concedentType;
    }

    public get organizationName(): string {
        return this._organizationName;
    }

    public get concedentName(): string {
        return this._concedentName;
    }

    public get nameHistory(): readonly NameHistoryEntry[] {
        return [...this._nameHistory].reverse();
    }

    public static create(
        input: CreateConcedentInput,
    ): Result<CreateConcedentResult> {
        const organizationName = input.organizationName.trim();
        const concedentName = input.concedentName.trim();

        const issues = [
            ...validation.validateRequiredText({
                path: ["organizationName"],
                value: organizationName,
                maxLength: ConcedentNameMaxLength,
            }),
            ...validation.validateRequiredText({
                path: ["concedentName"],
                value: concedentName,
                maxLength: ConcedentNameMaxLength,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const concedent = new Concedent({
            id: createUuid(),
            organizationId: input.organizationId,
            concedentType: input.concedentType as ConcedentType,
            organizationName,
            concedentName,
            nameHistory: [],
        });

        return success({
            concedent,
            domainEvents: [
                ConcedentCreatedEvent.create({
                    concedentId: concedent.id,
                    organizationId: concedent.organizationId,
                }),
            ],
        });
    }

    public update(
        organizationName: string,
        concedentName: string,
    ): Result<UpdateConcedentResult> {
        const normalizedOrganizationName = organizationName.trim();
        const normalizedConcedentName = concedentName.trim();

        const issues = [
            ...validation.validateRequiredText({
                path: ["organizationName"],
                value: normalizedOrganizationName,
                maxLength: ConcedentNameMaxLength,
            }),
            ...validation.validateRequiredText({
                path: ["concedentName"],
                value: normalizedConcedentName,
                maxLength: ConcedentNameMaxLength,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        if (normalizedConcedentName !== this._concedentName) {
            this.recordNameChange(this._concedentName);
        }

        this._organizationName = normalizedOrganizationName;
        this._concedentName = normalizedConcedentName;

        return success(this.buildUpdatedResult());
    }

    public registerContactDetailsUpdated(): UpdateConcedentResult {
        return this.buildUpdatedResult();
    }

    private recordNameChange(oldName: string): void {
        const toDate = new Date();
        const fromDate =
            this._nameHistory.at(-1)?.toDate ?? this.createdAt ?? toDate;

        this._nameHistory.push({ oldName, fromDate, toDate });
    }

    private buildUpdatedResult(): UpdateConcedentResult {
        return {
            domainEvents: [
                ConcedentUpdatedEvent.create({
                    concedentId: this._id,
                    organizationId: this._organizationId,
                }),
            ],
        };
    }
}
