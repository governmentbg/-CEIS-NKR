"use client";

import { useActionState, useId, useState } from "react";

import {
    type Keyword,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import type { Result } from "@/building-blocks/domain/result";

type SetActiveOrganizationAction = (
    previousResult: Result,
    formData: FormData,
) => Promise<Result>;

type OrganizationSwitcherOption = {
    readonly id: string;
    readonly name: string;
    readonly organizationType: OrganizationType;
    readonly organizationTypeLabel: string;
};

const initialResult: Result = {
    isSuccess: true,
};

export function OrganizationSwitcherClient({
    action,
    activeOrganizationId,
    labels,
    organizations,
}: {
    readonly action: SetActiveOrganizationAction;
    readonly activeOrganizationId: string;
    readonly labels: {
        readonly currentOrganization: string;
        readonly label: string;
        readonly switchFailed: string;
    };
    readonly organizations: readonly OrganizationSwitcherOption[];
}) {
    const t = useTranslator();
    const dropdownId = useId();
    const [isOpen, setIsOpen] = useState(false);
    const [result, formAction, pending] = useActionState(action, initialResult);
    const activeOrganization =
        organizations.find(
            (organization) => organization.id === activeOrganizationId,
        ) ?? organizations[0];
    const canSwitch = organizations.length > 1;
    const errorMessage = result.isSuccess
        ? null
        : t(result.error.messageKeyword as Keyword) || labels.switchFailed;

    if (!activeOrganization) {
        return null;
    }

    return (
        <section aria-label={labels.label} className="relative  px-4 py-3">
            {/* <p className="mb-2 text-[0.6875rem] font-extrabold uppercase tracking-normal text-slate-500">
                {labels.currentOrganization}
            </p> */}
            {canSwitch ? (
                <button
                    aria-controls={dropdownId}
                    aria-expanded={isOpen}
                    className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 border border-slate-300 bg-white px-3 py-2 text-left transition hover:border-[#2b5279] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b5279]"
                    disabled={pending}
                    onClick={() => setIsOpen((currentValue) => !currentValue)}
                    type="button"
                >
                    <OrganizationSummary organization={activeOrganization} />
                    <span
                        aria-hidden="true"
                        className={[
                            "size-2 shrink-0 border-b-2 border-r-2 border-[#2b5279] transition",
                            isOpen ? "rotate-225" : "rotate-45",
                        ].join(" ")}
                    />
                </button>
            ) : (
                <OrganizationSummary organization={activeOrganization} />
            )}

            {canSwitch && isOpen ? (
                <div
                    className="absolute left-4 right-4 top-27 z-20 border border-slate-300 bg-white shadow-lg"
                    id={dropdownId}
                >
                    {organizations.map((organization) => {
                        const active = organization.id === activeOrganizationId;

                        return (
                            <form action={formAction} key={organization.id}>
                                <input
                                    name="organizationId"
                                    type="hidden"
                                    value={organization.id}
                                />
                                <button
                                    aria-current={active ? "true" : undefined}
                                    className={[
                                        "flex min-h-12 w-full items-center px-3 py-2 text-left text-sm transition",
                                        active
                                            ? "cursor-default bg-slate-100 text-[#16486f]"
                                            : "cursor-pointer text-slate-700 hover:bg-slate-50 hover:text-[#16486f]",
                                    ].join(" ")}
                                    disabled={active || pending}
                                    type="submit"
                                >
                                    <OrganizationSummary
                                        organization={organization}
                                    />
                                </button>
                            </form>
                        );
                    })}
                </div>
            ) : null}

            {errorMessage ? (
                <p className="mt-2 border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                    {errorMessage}
                </p>
            ) : null}

            <div className="border-b border-slate-200 w-full pt-3"></div>
        </section>
    );
}

function OrganizationSummary({
    organization,
}: {
    readonly organization: OrganizationSwitcherOption;
}) {
    if (organization.organizationType === OrganizationType.SystemAdmin) {
        return (
            <div>
                <p className="font-bold">
                    {organization.organizationTypeLabel}
                </p>
            </div>
        );
    }

    return (
        <div>
            <p className="font-bold">{organization.name}</p>
            <p className="text-xs">{organization.organizationTypeLabel}</p>
        </div>
    );
}
