"use client";

import { useRouter } from "next/navigation";

import { str } from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";

export function ConcedentProfileRequiredDialog({
    canViewConcedentProfile,
    open,
    onOpenChangeAction,
    organizationId,
}: {
    readonly canViewConcedentProfile: boolean;
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly organizationId: string;
}) {
    const router = useRouter();

    return (
        <NkrDialog
            cancel={{ show: false }}
            confirm={
                canViewConcedentProfile
                    ? {
                          labelKeyword:
                              str.concessions.myConcessions.create
                                  .profileRequired.goToProfile,
                          onClick: () =>
                              router.push(
                                  `/concedent/${organizationId}/concedent-profile`,
                              ),
                      }
                    : {
                          labelKeyword: str.core.dialog.close,
                          onClick: () => onOpenChangeAction(false),
                      }
            }
            description={
                str.concessions.myConcessions.create.profileRequired.description
            }
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.concessions.myConcessions.create.profileRequired.title}
        />
    );
}
