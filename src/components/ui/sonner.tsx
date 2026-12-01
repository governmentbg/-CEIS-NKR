"use client";

import {
    IconAlertOctagon,
    IconAlertTriangle,
    IconCircleCheck,
    IconInfoCircle,
    IconLoader,
} from "@tabler/icons-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { tw } from "../lib/utils";

const Toaster = ({ ...props }: ToasterProps) => {
    const t = useTranslator();

    return (
        <Sonner
            theme="light"
            containerAriaLabel={t(str.core.notifications.regionLabel)}
            className="toaster group"
            icons={{
                success: <IconCircleCheck className="size-4" />,
                info: <IconInfoCircle className="size-4" />,
                warning: <IconAlertTriangle className="size-4" />,
                error: <IconAlertOctagon className="size-4" />,
                loading: <IconLoader className="size-4 animate-spin" />,
            }}
            style={
                {
                    "--normal-bg": "var(--popover)",
                    "--normal-text": "var(--popover-foreground)",
                    "--normal-border": "var(--border)",
                    "--border-radius": "var(--radius)",
                } as React.CSSProperties
            }
            toastOptions={{
                classNames: {
                    toast: tw`cn-toast`,
                    success: tw`bg-emerald-50! text-emerald-900! border-emerald-200!`,
                    info: tw`bg-sky-50! text-sky-900! border-sky-200!`,
                    warning: tw`bg-amber-50! text-amber-900! border-amber-200!`,
                    error: tw`bg-red-50! text-red-900! border-red-200!`,
                    loading: tw`bg-slate-50! text-slate-900! border-slate-200!`,
                },
            }}
            {...props}
        />
    );
};

export { Toaster };
