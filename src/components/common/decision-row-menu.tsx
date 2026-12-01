"use client";

import Link from "next/link";

import { str } from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";

// The actions of one row in a procedure's decisions list. Features that can do
// more with their decision than open it add their items as children.
export function DecisionRowMenu({
    children,
    href,
}: {
    readonly children?: React.ReactNode;
    readonly href: string;
}) {
    return (
        <NkrDropdownMenu
            align="end"
            triggerLabel={str.procedures.decision.list.actions}
        >
            <NkrDropdownMenuItem
                label={str.procedures.decision.list.open}
                render={<Link href={href} />}
            />
            {children}
        </NkrDropdownMenu>
    );
}
