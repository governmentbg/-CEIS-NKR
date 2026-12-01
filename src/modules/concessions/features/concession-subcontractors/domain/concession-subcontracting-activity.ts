import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";

export const ConcessionSubcontractingActivityValueMaxLength =
    StringType.Text250;

export interface ConcessionSubcontractingActivityProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionSubcontractingId: string;
    readonly value: string;
}

export interface CreateConcessionSubcontractingActivityInput {
    readonly concessionSubcontractingId: string;
    readonly value: string;
}

export class ConcessionSubcontractingActivity extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionSubcontractingId: string;
    private _value: string;

    public constructor(props: ConcessionSubcontractingActivityProps) {
        super(props);
        this._id = props.id;
        this._concessionSubcontractingId = props.concessionSubcontractingId;
        this._value = props.value;
    }

    public get id(): string {
        return this._id;
    }

    public get concessionSubcontractingId(): string {
        return this._concessionSubcontractingId;
    }

    public get value(): string {
        return this._value;
    }

    public static create(
        input: CreateConcessionSubcontractingActivityInput,
    ): Result<ConcessionSubcontractingActivity> {
        const value = input.value.trim();
        const issues = validation.validateRequiredText({
            path: ["value"],
            value,
            maxLength: ConcessionSubcontractingActivityValueMaxLength,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success(
            new ConcessionSubcontractingActivity({
                id: createUuid(),
                concessionSubcontractingId: input.concessionSubcontractingId,
                value,
            }),
        );
    }

    public updateValue(value: string): Result {
        const normalizedValue = value.trim();
        const issues = validation.validateRequiredText({
            path: ["value"],
            value: normalizedValue,
            maxLength: ConcessionSubcontractingActivityValueMaxLength,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._value = normalizedValue;
        return success();
    }
}
