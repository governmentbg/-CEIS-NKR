"use client";

import { createContext, useContext } from "react";

const MobileNavCloseContext = createContext<(() => void) | null>(null);

export const MobileNavCloseProvider = MobileNavCloseContext.Provider;

// Returns a no-op outside the mobile drawer, so the same nav renders unchanged
// in the desktop sidebar.
export function useCloseMobileNav(): () => void {
    return useContext(MobileNavCloseContext) ?? noop;
}

function noop() {}
