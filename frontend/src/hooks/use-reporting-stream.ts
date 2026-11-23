"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { API_BASE_URL } from "@/lib/constants";

interface ReportingEventData {
  type: string;
  scope?: "deals" | "leads" | "activities" | "settings" | string;
  timestamp?: string;
}

/**
 * Hook to subscribe to SSE reporting stream (/api/v1/reporting/stream)
 * and selectively invalidate TanStack Query caches on coarse signal updates.
 * Handles graceful reconnection and fallback when backend stream is unreachable.
 */
export function useReportingStream() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Only subscribe in browser environment and when authenticated
    if (typeof window === "undefined" || !user) return;

    let retryDelay = 3000;
    let isCancelled = false;

    function connect() {
      if (isCancelled) return;

      try {
        const streamUrl = `${API_BASE_URL}/reporting/stream`;
        const es = new EventSource(streamUrl, { withCredentials: true });
        eventSourceRef.current = es;

        es.onopen = () => {
          retryDelay = 3000;
        };

        const handleUpdate = (event: MessageEvent) => {
          try {
            const data: ReportingEventData = JSON.parse(event.data);
            const scope = data.scope;

            if (scope === "deals") {
              queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-funnel"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-pipeline-health"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-lost-reasons"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-personal-target"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-team-performance"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-admin-executive"] });
              queryClient.invalidateQueries({ queryKey: ["won-deals-metric"] });
              queryClient.invalidateQueries({ queryKey: ["deals"] });
            } else if (scope === "leads") {
              queryClient.invalidateQueries({ queryKey: ["leads-quick"] });
              queryClient.invalidateQueries({ queryKey: ["leads"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-lead-sources"] });
            } else if (scope === "activities") {
              queryClient.invalidateQueries({ queryKey: ["activities-quick"] });
              queryClient.invalidateQueries({ queryKey: ["activities"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-activity-breakdown"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-team-performance"] });
            } else if (scope === "settings") {
              queryClient.invalidateQueries({ queryKey: ["system-settings"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-personal-target"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-team-performance"] });
            } else {
              // General refresh for unspecified scope
              queryClient.invalidateQueries({ queryKey: ["reporting-funnel"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-pipeline-health"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-lost-reasons"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-lead-sources"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-personal-target"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-team-performance"] });
              queryClient.invalidateQueries({ queryKey: ["reporting-admin-executive"] });
            }
          } catch {
            // Silently ignore malformed SSE payload
          }
        };

        es.addEventListener("reporting_updated", handleUpdate);
        es.onmessage = handleUpdate;

        es.onerror = () => {
          es.close();
          eventSourceRef.current = null;
          // Reconnect with exponential backoff up to 30s
          if (!isCancelled) {
            retryTimeoutRef.current = setTimeout(() => {
              retryDelay = Math.min(retryDelay * 1.5, 30000);
              connect();
            }, retryDelay);
          }
        };
      } catch {
        // Fallback gracefully without throwing
        if (!isCancelled) {
          retryTimeoutRef.current = setTimeout(() => {
            connect();
          }, retryDelay);
        }
      }
    }

    connect();

    return () => {
      isCancelled = true;
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [queryClient, user]);
}
