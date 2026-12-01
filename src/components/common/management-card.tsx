import { cn } from "@/components/lib/utils";

// One action of a management page: a title, the precondition the action
// depends on, and exactly one control. An executable card carries a real
// status-changing button and is drawn with an accent; a guidance card carries a
// link to where the prerequisite is prepared.
export function ManagementCard({
    children,
    description,
    emphasis,
    title,
}: {
    readonly children: React.ReactNode;
    readonly description: string;
    readonly emphasis: "executable" | "guidance";
    readonly title: string;
}) {
    return (
        <section
            className={cn(
                "grid gap-3 rounded-lg border border-slate-200 p-4",
                emphasis === "executable" && "border-l-4 border-l-orange-500",
            )}
            data-emphasis={emphasis}
        >
            <h2 className="font-bold">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
            <div className="flex flex-wrap items-center gap-2">{children}</div>
        </section>
    );
}
