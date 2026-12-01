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
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import type { SubscriptionFilterType } from "./subscription-filter-type";

export interface SubscriptionFilterProps extends IAuditedEntity {
    readonly id: string;
    readonly emailSubscriptionId: string;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export interface CreateSubscriptionFilterInput {
    readonly emailSubscriptionId: string;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export interface UpdateSubscriptionFilterInput {
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export class SubscriptionFilter extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _emailSubscriptionId: string;
    private readonly _type: SubscriptionFilterType;
    private _filter: unknown;
    private _canonicalFilterKey: string;

    public constructor(props: SubscriptionFilterProps) {
        super(props);
        this._id = props.id;
        this._emailSubscriptionId = props.emailSubscriptionId;
        this._type = props.type;
        this._filter = props.filter;
        this._canonicalFilterKey = props.canonicalFilterKey;
    }

    public get id(): string {
        return this._id;
    }

    public get emailSubscriptionId(): string {
        return this._emailSubscriptionId;
    }

    public get type(): SubscriptionFilterType {
        return this._type;
    }

    public get filter(): unknown {
        return this._filter;
    }

    public get canonicalFilterKey(): string {
        return this._canonicalFilterKey;
    }

    public static create(
        input: CreateSubscriptionFilterInput,
    ): Result<SubscriptionFilter> {
        const issues: ValidationIssue[] = [
            ...validation.validateUuId({
                path: ["emailSubscriptionId"],
                value: input.emailSubscriptionId,
                isRequired: true,
            }),
            ...validation.validateRequiredText({
                path: ["canonicalFilterKey"],
                value: input.canonicalFilterKey,
                maxLength: StringType.TextMax,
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

        return success(
            new SubscriptionFilter({
                id: createUuid(),
                emailSubscriptionId: input.emailSubscriptionId,
                type: input.type,
                filter: input.filter,
                canonicalFilterKey: input.canonicalFilterKey,
            }),
        );
    }

    public update(input: UpdateSubscriptionFilterInput): Result {
        const issues: ValidationIssue[] = [
            ...validation.validateRequiredText({
                path: ["canonicalFilterKey"],
                value: input.canonicalFilterKey,
                maxLength: StringType.TextMax,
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

        this._filter = input.filter;
        this._canonicalFilterKey = input.canonicalFilterKey;
        return success();
    }
}
