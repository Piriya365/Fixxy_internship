"use client";

import { useCallback, useEffect, useState } from "react";
import type { DayAvailability } from "@fixxy/shared";
import { api } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";

export type AvailabilityState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: DayAvailability }
  | { status: "error"; message: string };

const POLL_MS = 30_000;

/** Live availability for one day: refetched when the date changes, on demand, and every 30 s while mounted. */
export function useAvailability(date: string | null) {
  const errorText = useErrorMessage();
  const [state, setState] = useState<AvailabilityState>({ status: "idle" });
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!date) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    // Keep showing the previous grid for the same day while a background refresh runs.
    setState((prev) => (prev.status === "ready" && prev.data.date === date ? prev : { status: "loading" }));
    api.appointments
      .availability(date, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ status: "error", message: errorText(error) });
      });
    return () => controller.abort();
  }, [date, tick]);

  useEffect(() => {
    if (!date) return;
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [date, refresh]);

  return { state, refresh };
}
