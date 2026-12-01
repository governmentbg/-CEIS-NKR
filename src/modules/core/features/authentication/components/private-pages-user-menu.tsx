"use client";

import { IconChevronDown } from "@tabler/icons-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { tw } from "@/components/lib/utils";

export function PrivatePagesUserMenu({
    firstName,
    imageUrl,
    lastName,
    signOutAction,
    userEmail,
    workspace,
}: {
    readonly firstName: string | null;
    readonly imageUrl: string | null;
    readonly lastName: string | null;
    readonly signOutAction: ComponentProps<"form">["action"];
    readonly userEmail: string;
    readonly workspace?: {
        readonly titleKeyword: Keyword;
        readonly url: string;
    } | null;
}) {
    const fallbackLabel = resolveUserMenuLabel({
        firstName,
        lastName,
        userEmail,
    });

    return (
        <NkrDropdownMenu
            align="end"
            contentClassName={tw`w-auto min-w-40 max-w-72`}
            triggerLabel={str.core.userMenu.label}
            triggerClassName={tw`size-auto h-8 max-w-52 gap-2 border-transparent bg-transparent px-1 text-slate-900 hover:bg-slate-50 active:bg-slate-100 sm:max-w-xs`}
            trigger={
                <>
                    {imageUrl ? (
                        <span
                            aria-label={fallbackLabel}
                            className="size-7 shrink-0 rounded-full bg-slate-100 bg-cover bg-center ring-1 ring-slate-200"
                            role="img"
                            style={{
                                backgroundImage: `url("${imageUrl.replaceAll('"', '\\"')}")`,
                            }}
                        />
                    ) : (
                        <span className="truncate text-xs font-bold">
                            {fallbackLabel}
                        </span>
                    )}
                    <IconChevronDown />
                </>
            }
        >
            {workspace ? (
                <NkrDropdownMenuItem
                    render={<Link href={workspace.url} />}
                    label={workspace.titleKeyword}
                />
            ) : null}
            <NkrDropdownMenuItem
                render={<Link href="/user-profile" />}
                label={str.core.userMenu.profile}
            />
            <form action={signOutAction}>
                <NkrDropdownMenuItem
                    closeOnClick={false}
                    nativeButton
                    variant="destructive"
                    render={<button type="submit" className="w-full" />}
                    label={str.core.auth.signOut}
                />
            </form>
        </NkrDropdownMenu>
    );
}

function resolveUserMenuLabel({
    firstName,
    lastName,
    userEmail,
}: {
    readonly firstName: string | null;
    readonly lastName: string | null;
    readonly userEmail: string;
}): string {
    return firstName?.trim() || lastName?.trim() || userEmail;
}
