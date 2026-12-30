import type { ComponentType } from "react";

/**
 * A component whose code is fetched on `ready()`, not with the page. Unlike next/dynamic it's only
 * shown once the code is here, because React holds back anything it had to wait for by 300 ms.
 */
export function late<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  const Late = (props: P) => (Loaded ? <Loaded {...props} /> : null);
  return Object.assign(Late, { ready: async () => { Loaded ??= await load(); } });
}
