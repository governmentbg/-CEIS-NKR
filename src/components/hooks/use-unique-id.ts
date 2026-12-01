"use client";

import * as React from "react";

export function useUniqueId(id?: string, prefix = "id") {
    const reactId = React.useId();

    return id ?? `${prefix}-${reactId.replaceAll(":", "")}`;
}
