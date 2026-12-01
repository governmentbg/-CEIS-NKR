import Link from "next/link";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { Button } from "@/components/ui/button";

export default async function ForbiddenPage() {
    const t = await getTranslator();

    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
            <h1 className="text-2xl font-bold">
                {t(str.core.forbidden.title)}
            </h1>
            <p className="text-muted-foreground">
                {t(str.core.forbidden.description)}
            </p>
            <Button
                className="h-9 lg:h-11"
                render={<Link href="/" />}
                nativeButton={false}
                color="blue"
                emphasis="tertiary"
            >
                {t(str.core.start)}
            </Button>
        </main>
    );
}
