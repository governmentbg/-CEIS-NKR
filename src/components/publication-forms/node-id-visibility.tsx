"use client";

import { createContext, useContext } from "react";

import { bgFormKeyPrefix } from "@/building-blocks/publication-forms-shared/domain";

// eForms node ids are official BT/BG codes that operators cross-check against
// TED documentation and validation output, so they belong next to the label.
// Bulgarian form node ids are ours alone and carry no such meaning.
function showsNodeIds(formKey: string): boolean {
    return !formKey.startsWith(bgFormKeyPrefix);
}

// Kept out of the form state so a per-keystroke answer change does not
// invalidate it and re-render every field label.
const NodeIdVisibilityContext = createContext(true);

export function NodeIdVisibilityProvider({
    formKey,
    children,
}: {
    readonly formKey: string;
    readonly children: React.ReactNode;
}) {
    return (
        <NodeIdVisibilityContext.Provider value={showsNodeIds(formKey)}>
            {children}
        </NodeIdVisibilityContext.Provider>
    );
}

export function useShowsNodeIds(): boolean {
    return useContext(NodeIdVisibilityContext);
}
