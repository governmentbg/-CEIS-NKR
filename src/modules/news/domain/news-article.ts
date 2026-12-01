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
import { NewsArticleThumbnailUpdatedEvent } from "./domain-events";

export const NewsArticleTitleMaxLength = StringType.Text250;
export const NewsArticleHtmlContentMaxLength = StringType.TextMax;

export interface NewsArticleProps extends IAuditedEntity {
    readonly id: string;
    readonly title: string;
    readonly isPublic: boolean;
    readonly isDraft: boolean;
    readonly htmlContent: string;
    readonly contentText: string;
    readonly thumbnailImageUrl: string | null;
    readonly thumbnailImageId: string | null;
    readonly publishedAt: Date | null;
    readonly publishedByUserId: string | null;
    readonly lastEditedAt: Date;
    readonly lastEditedByUserId: string;
}

export interface UpdateNewsArticleContentInput {
    readonly title: string;
    readonly htmlContent: string;
    readonly contentText: string;
    readonly thumbnailImageId: string | null;
    readonly thumbnailImageUrl: string | null;
    readonly isPublic: boolean;
}

export interface UpdateNewsArticleContentResult {
    readonly domainEvents: readonly NewsArticleThumbnailUpdatedEvent[];
}

export class NewsArticle extends AuditedEntityBase {
    private readonly _id: string;
    private _title: string;
    private _isPublic: boolean;
    private _isDraft: boolean;
    private _htmlContent: string;
    private _contentText: string;
    private _thumbnailImageUrl: string | null;
    private _thumbnailImageId: string | null;
    private _publishedAt: Date | null;
    private _publishedByUserId: string | null;
    private _lastEditedAt: Date;
    private _lastEditedByUserId: string;

    public constructor(props: NewsArticleProps) {
        super(props);
        this._id = props.id;
        this._title = props.title;
        this._isPublic = props.isPublic;
        this._isDraft = props.isDraft;
        this._htmlContent = props.htmlContent;
        this._contentText = props.contentText;
        this._thumbnailImageUrl = props.thumbnailImageUrl;
        this._thumbnailImageId = props.thumbnailImageId;
        this._publishedAt = props.publishedAt
            ? new Date(props.publishedAt)
            : null;
        this._publishedByUserId = props.publishedByUserId;
        this._lastEditedAt = new Date(props.lastEditedAt);
        this._lastEditedByUserId = props.lastEditedByUserId;
    }

    public get id(): string {
        return this._id;
    }

    public get title(): string {
        return this._title;
    }

    public get isPublic(): boolean {
        return this._isPublic;
    }

    public get isDraft(): boolean {
        return this._isDraft;
    }

    public get htmlContent(): string {
        return this._htmlContent;
    }

    public get contentText(): string {
        return this._contentText;
    }

    public get thumbnailImageUrl(): string | null {
        return this._thumbnailImageUrl;
    }

    public get thumbnailImageId(): string | null {
        return this._thumbnailImageId;
    }

    public get publishedAt(): Date | null {
        return this._publishedAt ? new Date(this._publishedAt) : null;
    }

    public get publishedByUserId(): string | null {
        return this._publishedByUserId;
    }

    public get lastEditedAt(): Date {
        return new Date(this._lastEditedAt);
    }

    public get lastEditedByUserId(): string {
        return this._lastEditedByUserId;
    }

    // Creates an empty draft the moment "Create Article" is opened, before
    // the author has entered a title or content, so an id exists for
    // scoping thumbnail/body uploads. `updateContent` carries the same
    // required-title/content validation that a plain `create` would have
    // enforced, so the first real save (which always finds and updates this
    // row rather than inserting a new one) is where that validation runs.
    public static createDraft(actorUserId: string): NewsArticle {
        const now = new Date();

        return new NewsArticle({
            id: createUuid(),
            title: "",
            htmlContent: "",
            contentText: "",
            isPublic: false,
            isDraft: true,
            thumbnailImageId: null,
            thumbnailImageUrl: null,
            publishedAt: null,
            publishedByUserId: null,
            lastEditedAt: now,
            lastEditedByUserId: actorUserId,
        });
    }

    public updateContent(
        input: UpdateNewsArticleContentInput,
        actorUserId: string,
    ): Result<UpdateNewsArticleContentResult> {
        const title = input.title.trim();
        const htmlContent = input.htmlContent.trim();
        const issues = validateContent({
            title,
            htmlContent,
            thumbnailImageId: input.thumbnailImageId,
        });
        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const oldThumbnailImageId = this._thumbnailImageId;
        const newThumbnailImageId = input.thumbnailImageId;

        this._title = title;
        this._htmlContent = htmlContent;
        this._contentText = input.contentText.trim();
        this._isDraft = false;
        this._thumbnailImageId = newThumbnailImageId;
        this._thumbnailImageUrl = input.thumbnailImageUrl;
        this._lastEditedAt = new Date();
        this._lastEditedByUserId = actorUserId;

        // setPublic always re-stamps publishedAt/publishedByUserId to now, which is
        // correct for an explicit publish action but would overwrite the original
        // publish record on every content-only edit if called unconditionally here.
        if (input.isPublic !== this.isPublic) {
            const setPublicResult = this.setPublic(input.isPublic, actorUserId);
            if (!setPublicResult.isSuccess) {
                return setPublicResult;
            }
        }

        return success({
            domainEvents:
                oldThumbnailImageId !== newThumbnailImageId
                    ? [
                          NewsArticleThumbnailUpdatedEvent.create({
                              newsArticleId: this._id,
                              oldThumbnailImageId,
                              newThumbnailImageId,
                          }),
                      ]
                    : [],
        });
    }

    public setPublic(isPublic: boolean, actorUserId: string): Result {
        this._isPublic = isPublic;
        if (isPublic) {
            this._publishedAt = new Date();
            this._publishedByUserId = actorUserId;
        }
        return success();
    }
}

function validateContent(input: {
    readonly title: string;
    readonly htmlContent: string;
    readonly thumbnailImageId: string | null;
}): readonly ValidationIssue[] {
    return [
        ...validation.validateRequiredText({
            path: ["title"],
            value: input.title,
            maxLength: NewsArticleTitleMaxLength,
        }),
        ...validation.validateRequiredText({
            path: ["htmlContent"],
            value: input.htmlContent,
            maxLength: NewsArticleHtmlContentMaxLength,
        }),
        ...validation.validateUuId({
            path: ["thumbnailImageId"],
            value: input.thumbnailImageId,
            isRequired: false,
        }),
    ];
}
