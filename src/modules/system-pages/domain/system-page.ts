import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import type { SystemPageType } from "./system-page-type";

export const SystemPageHtmlContentMaxLength = StringType.TextMax;

export interface SystemPageProps extends IAuditedEntity {
    readonly id: string;
    readonly type: SystemPageType;
    readonly htmlContent: string;
}

export interface CreateSystemPageInput {
    readonly type: SystemPageType;
    readonly htmlContent: string;
}

export class SystemPage extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _type: SystemPageType;
    private _htmlContent: string;

    public constructor(props: SystemPageProps) {
        super(props);
        this._id = props.id;
        this._type = props.type;
        this._htmlContent = props.htmlContent;
    }

    public get id(): string {
        return this._id;
    }

    public get type(): SystemPageType {
        return this._type;
    }

    public get htmlContent(): string {
        return this._htmlContent;
    }

    public static create(input: CreateSystemPageInput): Result<SystemPage> {
        const htmlContent = input.htmlContent.trim();
        const issues = validateHtmlContent(htmlContent);

        const [firstIssue] = issues;
        if (firstIssue) {
            return toValidationFailure(firstIssue, issues);
        }

        return success(
            new SystemPage({
                id: createUuid(),
                type: input.type,
                htmlContent,
            }),
        );
    }

    public updateHtmlContent(htmlContent: string): Result {
        const normalizedHtmlContent = htmlContent.trim();
        const issues = validateHtmlContent(normalizedHtmlContent);

        const [firstIssue] = issues;
        if (firstIssue) {
            return toValidationFailure(firstIssue, issues);
        }

        this._htmlContent = normalizedHtmlContent;

        return success();
    }
}

function validateHtmlContent(htmlContent: string): readonly ValidationIssue[] {
    return validation.validateMaxLength({
        path: ["htmlContent"],
        value: htmlContent,
        maxLength: SystemPageHtmlContentMaxLength,
    });
}

function toValidationFailure(
    firstIssue: ValidationIssue,
    issues: readonly ValidationIssue[],
): FailureResult {
    return failure({
        kind: failureKind.validation,
        messageKeyword: firstIssue.messageKeyword,
        issues,
    });
}
