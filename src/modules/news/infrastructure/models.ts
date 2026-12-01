export type NewsArticleListItem = {
    readonly id: string;
    readonly title: string;
    readonly contentText: string;
    readonly isPublic: boolean;
    readonly thumbnailImageUrl: string | null;
    readonly lastEditedAt: Date;
    readonly publishedAt: Date | null;
};

export type NewsArticleHeadline = {
    readonly id: string;
    readonly title: string;
    readonly publishedAt: Date | null;
};

export type NewsArticleDetails = {
    readonly id: string;
    readonly title: string;
    readonly htmlContent: string;
    readonly isPublic: boolean;
    readonly isDraft: boolean;
    readonly thumbnailImageId: string | null;
    readonly thumbnailImageUrl: string | null;
    readonly publishedAt: Date | null;
    readonly lastEditedAt: Date;
};
