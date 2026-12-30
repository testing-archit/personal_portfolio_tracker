/** Everything in app/(app), except the home page and shared links. tests/site.test.ts checks none is missing. */
export const PRIVATE = ["compare", "family", "holding", "join", "live", "login", "recap", "share-card", "tax", "wealth"];
const pattern = new RegExp(`^/(${PRIVATE.join("|")})(/|$)`);
export const isPrivate = (path: string) => pattern.test(path);
export const hasSession = (cookies: { name: string }[]) => cookies.some(({ name }) => /^sb-.+-auth-token/.test(name));
