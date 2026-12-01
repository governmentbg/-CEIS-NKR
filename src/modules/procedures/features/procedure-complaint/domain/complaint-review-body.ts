export const ComplaintReviewBody = {
    Cpc: "CPC",
    Sac: "SAC",
} as const;

export type ComplaintReviewBody =
    (typeof ComplaintReviewBody)[keyof typeof ComplaintReviewBody];

export function isValidComplaintReviewBody(
    value: string,
): value is ComplaintReviewBody {
    return Object.values(ComplaintReviewBody).includes(
        value as ComplaintReviewBody,
    );
}
