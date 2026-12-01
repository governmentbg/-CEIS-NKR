"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const loginImages = [
    "/login-images/login-1.jpg",
    "/login-images/login-2.jpg",
    "/login-images/login-3.jpg",
    "/login-images/login-4.jpg",
] as const;

const rotationIntervalMs = 3000;

export function LoginImageCarousel() {
    const [{ activeIndex, previousIndex }, setIndices] = useState({
        activeIndex: 0,
        previousIndex: -1,
    });

    useEffect(() => {
        if (loginImages.length <= 1) {
            return;
        }

        const intervalId = setInterval(() => {
            setIndices((current) => ({
                activeIndex: (current.activeIndex + 1) % loginImages.length,
                previousIndex: current.activeIndex,
            }));
        }, rotationIntervalMs);

        return () => clearInterval(intervalId);
    }, []);

    return (
        <div className="absolute inset-0" aria-hidden="true">
            {loginImages.map((source, index) => {
                const isActive = index === activeIndex;
                const isLeaving = index === previousIndex;

                // On the very first render no rotation has happened yet
                // (previousIndex is -1), so show the active image straight
                // away. The fade only applies once images start rotating.
                const hasRotated = previousIndex !== -1;

                const layerClassName = getLayerClassName({
                    isActive,
                    isLeaving,
                    hasRotated,
                });

                return (
                    <div
                        key={source}
                        className={["absolute inset-0", layerClassName].join(
                            " ",
                        )}
                    >
                        <Image
                            src={source}
                            alt=""
                            fill
                            priority={index === 0}
                            loading={index === 0 ? "eager" : undefined}
                            sizes="50vw"
                            className="object-cover"
                        />
                    </div>
                );
            })}
        </div>
    );
}

function getLayerClassName({
    isActive,
    isLeaving,
    hasRotated,
}: {
    readonly isActive: boolean;
    readonly isLeaving: boolean;
    readonly hasRotated: boolean;
}): string {
    if (isActive) {
        return hasRotated ? "login-image-fade-in z-10" : "z-10 opacity-100";
    }

    return isLeaving ? "z-0 opacity-100" : "z-0 opacity-0";
}
