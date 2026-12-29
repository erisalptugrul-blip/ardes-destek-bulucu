import { useSyncExternalStore } from "react";
declare const STATIC_SITE: boolean;
const push = (path: string) => STATIC_SITE ? void (location.hash = path) : window.dispatchEvent(new CustomEvent("preview:go", { detail: path }));
export const useRouter = () => ({ push });
let path = STATIC_SITE && location.hash.startsWith("#/") ? decodeURI(location.hash.slice(1)) : "/";
const listen = (cb: () => void) => {
  const go = (e: Event) => { path = (e as CustomEvent<string>).detail; cb(); };
  window.addEventListener("preview:go", go);
  return () => window.removeEventListener("preview:go", go);
};
export const usePathname = () => useSyncExternalStore(listen, () => path);
