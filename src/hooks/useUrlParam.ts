import { useSyncExternalStore } from "react";

/*
 * One value in the page address (`?photo=…`), so it can be linked to and the
 * back button undoes it. `useSearchParams` would do, but it drops the whole
 * component out of a static page's HTML; this reads the same thing after
 * hydration, and every component using the same name stays in step.
 */
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
};

export const useUrlParam = (name: string) => {
  const value = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(name) ?? undefined,
    () => undefined,
  );

  const setValue = (next: string | undefined, method: "push" | "replace" = "replace") => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set(name, next);
    else url.searchParams.delete(name);
    window.history[method === "push" ? "pushState" : "replaceState"](null, "", url);
    listeners.forEach((listener) => listener());
  };

  return [value, setValue] as const;
};
