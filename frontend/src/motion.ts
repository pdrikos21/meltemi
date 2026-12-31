const setting = window.matchMedia?.("(prefers-reduced-motion: reduce)");

/** Whether the person asked their device for less movement. */
export const calm = () => setting?.matches ?? false;
