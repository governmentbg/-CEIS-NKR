import { IconDeviceSim } from "@tabler/icons-react";

import { cn } from "@/components/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

export function ExternalSamlSignIn({
    disabledMessage,
    href,
    label,
}: {
    disabledMessage: string;
    href: string | null;
    label: string;
}) {
    if (!href) {
        return (
            <div className="flex w-full flex-col gap-3">
                <Button
                    type="button"
                    disabled
                    color="orange"
                    emphasis="primary"
                    className="w-full justify-between"
                >
                    <IconDeviceSim />
                    <span>{label}</span>
                </Button>
                <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                    {disabledMessage}
                </p>
            </div>
        );
    }

    // A plain anchor rather than a router link: the target is the eAuth
    // sign-in route handler, which answers with a self-posting SAML form
    // instead of an application page.
    return (
        <div className="flex w-full flex-col gap-3">
            <a
                href={href}
                className={cn(
                    buttonVariants({ color: "orange", emphasis: "primary" }),
                    "w-full justify-between",
                )}
            >
                <IconDeviceSim />
                <span>{label}</span>
            </a>
        </div>
    );
}
