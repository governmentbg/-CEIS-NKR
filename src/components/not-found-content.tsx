import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { Button } from "@/components/ui/button";

export async function NotFoundContent() {
    const t = await getTranslator();

    return (
        <>
            <h1 className="text-2xl font-bold">{t(str.core.notFound.title)}</h1>
            <p className="text-muted-foreground">
                {t(str.core.notFound.description)}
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
        </>
    );
}
