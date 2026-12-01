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

export const ContentPageHtmlMaxLength = StringType.TextMax;

export interface ContentPageProps extends IAuditedEntity {
    readonly id: string;
    readonly htmlContent: string;
}

export interface CreateContentPageInput {
    readonly htmlContent: string;
}

export class ContentPage extends AuditedEntityBase {
    private readonly _id: string;
    private _htmlContent: string;

    public constructor(props: ContentPageProps) {
        super(props);
        this._id = props.id;
        this._htmlContent = props.htmlContent;
    }

    public get id(): string {
        return this._id;
    }

    public get htmlContent(): string {
        return this._htmlContent;
    }

    public static create(input: CreateContentPageInput): Result<ContentPage> {
        const htmlContent = input.htmlContent.trim();
        const issues = validation.validateMaxLength({
            path: ["htmlContent"],
            value: htmlContent,
            maxLength: ContentPageHtmlMaxLength,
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
            new ContentPage({
                id: createUuid(),
                htmlContent,
            }),
        );
    }

    public updateHtmlContent(htmlContent: string): Result {
        const normalizedHtmlContent = htmlContent.trim();
        const issues = validation.validateMaxLength({
            path: ["htmlContent"],
            value: normalizedHtmlContent,
            maxLength: ContentPageHtmlMaxLength,
        });
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }
        this._htmlContent = normalizedHtmlContent;
        return success();
    }
}
