// How something on a page asks to be seen when it changes while it's scrolled off
// the top (a new dish under its lid): the Screen glides back just far enough, and
// stays put when it's in view already. Outside a scrolling Screen it does nothing.

import { createContext, useContext } from 'react';

/** Takes where the thing starts, from the top of the page. */
export type BringBack = (y: number) => void;

const Context = createContext<BringBack>(() => {});
export const BringBackProvider = Context.Provider;
export const useBringBack = (): BringBack => useContext(Context);
