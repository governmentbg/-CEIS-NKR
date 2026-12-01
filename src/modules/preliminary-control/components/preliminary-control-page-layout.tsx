import { notFound } from "next/navigation";
import { str } from "@/building-blocks/application/localization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { getPreliminaryControlHeader } from "../application/get-preliminary-control-header/get-preliminary-control-header";
import { preliminaryControlsPath } from "../application/preliminary-control-paths";
import { PreliminaryControlTabs } from "./preliminary-control-tabs";
import { RenamePreliminaryControlButton } from "./rename-preliminary-control-button";

export async function PreliminaryControlPageLayout({
    controlId,
    children,
}: {
    readonly controlId: string;
    readonly children: React.ReactNode;
}) {
    const control = await getPreliminaryControlHeader(controlId);
    if (!control) {
        notFound();
    }

    return (
        <PrivatePageLayout
            action={
                <RenamePreliminaryControlButton
                    controlId={control.id}
                    name={control.name}
                />
            }
            breadcrumbs={[
                {
                    href: preliminaryControlsPath,
                    label: str.preliminaryControl.list.title,
                },
                { text: control.name },
            ]}
            title={control.name}
        >
            <PreliminaryControlTabs controlId={control.id} />
            {children}
        </PrivatePageLayout>
    );
}
