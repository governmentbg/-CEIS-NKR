import type { NameHistoryTimelineEntry } from "@/building-blocks/domain/name-history";
import type { OrganizationType } from "@/building-blocks/domain/organization-type";
import type { Invitation } from "../domain/invitation";

export interface InvitationEmailDetails {
    readonly email: string;
    readonly id: string;
    readonly organizationName: string;
}

export interface SystemAdminEmployeeRow {
    readonly email: string;
    readonly role: string;
}

export interface InvitationDetails {
    readonly invitation: Invitation;
    readonly organizationName: string;
}

export interface OrganizationEmployeeListItem {
    readonly createdAt: Date;
    readonly email: string;
    readonly firstName: string | null;
    readonly id: string;
    readonly lastName: string | null;
    readonly role: string;
    readonly status: string;
    readonly userId: string;
}

export interface OrganizationInvitationListItem {
    readonly createdAt: Date;
    readonly email: string;
    readonly expiresAt: Date;
    readonly id: string;
    readonly role: string | null;
    readonly status: string;
}

export interface OrganizationProfileDetails {
    readonly id: string;
    readonly name: string;
    readonly nameHistory: readonly NameHistoryTimelineEntry[];
}

export interface OrganizationSwitcherOption {
    readonly id: string;
    readonly name: string;
    readonly organizationType: OrganizationType;
}
