import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import type { NameHistoryTimelineEntry } from "@/building-blocks/domain/name-history";
import type { OrganizationStatus } from "@/building-blocks/domain/organization-status";
import type { ListQueryParams } from "@/building-blocks/domain/pagination";
import type { ConcedentContactDetailsType } from "../../domain/concedent-contact-details-type";

export type ConcedentReadModel = {
    readonly id: string;
    readonly organizationId: string;
    readonly concedentType: ConcedentType;
    readonly organizationName: string;
    readonly concedentName: string;
};

export type ConcedentContactDetailsReadModel = {
    readonly type: ConcedentContactDetailsType;
    readonly districtId: string | null;
    readonly municipalityId: string | null;
    readonly settlementId: string | null;
    readonly nutsCode: string | null;
    readonly postCode: string | null;
    readonly address: string | null;
    readonly email: string | null;
    readonly websiteUrl: string | null;
    readonly phoneNumber: string | null;
    readonly faxNumber: string | null;
    readonly serviceName: string | null;
};

// The profile page renders the concedent's core data plus its two contact
// sections (one per `ConcedentContactDetailsType`). Each section is exposed as a
// discrete field so callers never find-by-type, and render order stays fixed.
export type ConcedentProfileReadModel = ConcedentReadModel & {
    readonly concedentContact: ConcedentContactDetailsReadModel | null;
    readonly serviceContact: ConcedentContactDetailsReadModel | null;
    // `concedentName` has its own history; `organizationName` mirrors
    // Organization.name, so its history comes from the Organization entity.
    readonly concedentNameHistory: readonly NameHistoryTimelineEntry[];
    readonly organizationNameHistory: readonly NameHistoryTimelineEntry[];
};

export type ConcedentListItem = {
    readonly id: string;
    readonly organizationId: string;
    readonly concedentName: string;
    readonly organizationName: string;
    readonly concedentType: ConcedentType;
    readonly organizationStatus: OrganizationStatus;
    readonly createdAt: Date;
    readonly concedentNameHistory: readonly NameHistoryTimelineEntry[];
    readonly organizationNameHistory: readonly NameHistoryTimelineEntry[];
};

/** Columns the concedents list can be sorted by (validated against URL input). */
export type ConcedentSortColumn =
    | "concedentName"
    | "organizationName"
    | "concedentType"
    | "createdAt";

/** Repository-facing list query: pagination/sort/search plus type and status filters. */
export type ConcedentListQuery = ListQueryParams<ConcedentSortColumn> & {
    readonly types?: readonly ConcedentType[];
    readonly statuses?: readonly OrganizationStatus[];
};

export type ConcedentActiveEmployeesRow = {
    readonly organizationId: string;
    readonly organizationName: string;
    readonly organizationStatus: OrganizationStatus;
    readonly employees: readonly {
        readonly email: string;
        readonly role: string;
    }[];
};
