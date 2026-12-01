export const ConcedentContactDetailsType = {
    Concedent: "concedent",
    Service: "service",
} as const;

export type ConcedentContactDetailsType =
    (typeof ConcedentContactDetailsType)[keyof typeof ConcedentContactDetailsType];
