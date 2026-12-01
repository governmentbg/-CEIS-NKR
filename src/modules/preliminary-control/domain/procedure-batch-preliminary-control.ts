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

export const ProcedureBatchPreliminaryControlNameMaxLength =
    StringType.Text1000;

export interface ProcedureBatchPreliminaryControlProps extends IAuditedEntity {
    readonly id: string;
    readonly name: string;
}

export interface CreateProcedureBatchPreliminaryControlInput {
    readonly name: string;
}

export class ProcedureBatchPreliminaryControl extends AuditedEntityBase {
    private readonly _id: string;
    private _name: string;

    public constructor(props: ProcedureBatchPreliminaryControlProps) {
        super(props);
        this._id = props.id;
        this._name = props.name;
    }

    public get id(): string {
        return this._id;
    }

    public get name(): string {
        return this._name;
    }

    public static create(
        input: CreateProcedureBatchPreliminaryControlInput,
    ): Result<{ readonly control: ProcedureBatchPreliminaryControl }> {
        const nameResult = validateName(input.name);
        if (!nameResult.isSuccess) {
            return nameResult;
        }

        return success({
            control: new ProcedureBatchPreliminaryControl({
                id: createUuid(),
                name: nameResult.value,
            }),
        });
    }

    public rename(name: string): Result {
        const nameResult = validateName(name);
        if (!nameResult.isSuccess) {
            return nameResult;
        }

        this._name = nameResult.value;

        return success();
    }
}

function validateName(name: string): Result<string> {
    const normalizedName = name.trim();
    const issues = validation.validateRequiredText({
        path: ["name"],
        value: normalizedName,
        maxLength: ProcedureBatchPreliminaryControlNameMaxLength,
    });

    const [firstIssue] = issues;
    if (firstIssue) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: firstIssue.messageKeyword,
            issues,
        });
    }

    return success(normalizedName);
}
