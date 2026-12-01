"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn } from "@/components/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface PublicationFormStep {
    readonly id: string;
    readonly title: string;
    readonly errorCount: number;
}

interface PublicationFormPagerProps {
    readonly steps: readonly PublicationFormStep[];
    readonly currentIndex: number;
    readonly onSelect: (index: number) => void;
    readonly onPrevious: () => void;
    readonly onNext: () => void;
}

export function PublicationFormPager({
    steps,
    currentIndex,
    onSelect,
    onPrevious,
    onNext,
}: PublicationFormPagerProps) {
    const t = useTranslator();

    if (steps.length <= 1) {
        return null;
    }

    return (
        <div className="flex flex-col gap-4">
            <nav
                aria-label={t(str.publicationForms.pager.steps)}
                className="flex flex-wrap gap-2"
            >
                {steps.map((step, index) => (
                    <button
                        key={step.id}
                        type="button"
                        aria-current={
                            index === currentIndex ? "step" : undefined
                        }
                        onClick={() => onSelect(index)}
                        className={cn(
                            "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm",
                            index === currentIndex
                                ? "border-blue-500 bg-blue-50 text-blue-900"
                                : "border-border text-blacks-700",
                        )}
                    >
                        <span>
                            {index + 1}. {step.title}
                        </span>
                        {step.errorCount > 0 && (
                            <Badge variant="destructive">
                                {step.errorCount}
                            </Badge>
                        )}
                    </button>
                ))}
            </nav>
            <div className="flex justify-between">
                <Button
                    type="button"
                    emphasis="tertiary"
                    disabled={currentIndex <= 0}
                    onClick={onPrevious}
                >
                    {t(str.publicationForms.pager.previous)}
                </Button>
                <Button
                    type="button"
                    emphasis="secondary"
                    disabled={currentIndex >= steps.length - 1}
                    onClick={onNext}
                >
                    {t(str.publicationForms.pager.next)}
                </Button>
            </div>
        </div>
    );
}
