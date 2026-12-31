/**
 * What a gate has to ask about: the token of a scanned address, or a code that somebody typed.
 * A ticket holds an address, so that the camera of any phone can open it.
 */
export const ticketOf = (text: string) => /\/check\/([\w-]+)\/?$/.exec(text.trim())?.[1] ?? text.trim();
