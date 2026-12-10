"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { subscribeToChanges } from "@/lib/game/api";

type Live<T> = {
  data: T | undefined;
  error: unknown;
  refresh: () => void;
};

/**
 * Loads `load()` and keeps it fresh: on every Realtime signal for the topics
 * `topicsFor` names (it may depend on what has loaded), every `intervalMs` as a
 * fallback for blocked WebSockets, and when the tab comes back into view.
 */
export function useLive<T>(
  load: (() => Promise<T>) | null,
  topicsFor: (data: T | undefined) => readonly string[],
  intervalMs: number,
): Live<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const loadRef = useRef(load);
  const inFlight = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    loadRef.current = load;
  });

  const refresh = useCallback(() => {
    const run = () => {
      const current = loadRef.current;
      if (!current) return;
      if (inFlight.current) {
        again.current = true;
        return;
      }
      inFlight.current = true;
      current()
        .then((next) => {
          setData(next);
          setError(undefined);
        })
        .catch((reason: unknown) => setError(reason))
        .finally(() => {
          inFlight.current = false;
          if (again.current) {
            again.current = false;
            run();
          }
        });
    };
    run();
  }, []);

  const enabled = load !== null;
  const topicKey = topicsFor(data).join("|");

  useEffect(() => {
    if (!enabled) return;
    refresh();
    const unsubscribes = topicKey ? topicKey.split("|").map((topic) => subscribeToChanges(topic, refresh)) : [];
    const timer = window.setInterval(refresh, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe());
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, topicKey, intervalMs, refresh]);

  return { data, error, refresh };
}

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

/** Origin of the running app, e.g. https://team-game.vercel.app (empty during SSR). */
export function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}
