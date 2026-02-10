"use client";

import { getLogger } from "@offline-calendar/shared";
import { PollingSyncEngine } from "@offline-calendar/sync-polling";
import { usePathname } from "next/navigation";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useStore } from "./StoreProvider";

const logger = getLogger();

const SyncEngineContext = createContext<PollingSyncEngine | null>(null);

/** Routes where the sync engine should not run (no polling). Chaos only uses IndexedDB + optional API POST for create. */
function isChaosRoute(pathname: string | null): boolean {
  return pathname != null && pathname.startsWith("/dev/chaos");
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const repository = useStore();
  const repositoryRef = useRef(repository);
  const engineRef = useRef<PollingSyncEngine | null>(null);
  const handlersRef = useRef<{
    handleVisibilityChange: (() => void) | null;
    handleForceSync: (() => void) | null;
  }>({
    handleVisibilityChange: null,
    handleForceSync: null,
  });
  const [, setEngineReady] = useState(false);

  // Update ref when repository changes
  useEffect(() => {
    repositoryRef.current = repository;
  }, [repository]);

  useEffect(() => {
    if (isChaosRoute(pathname)) {
      if (engineRef.current) {
        logger.info("On /dev/chaos: stopping sync engine (no polling)");
        const engine = engineRef.current;
        engineRef.current = null;
        if (handlersRef.current.handleVisibilityChange) {
          document.removeEventListener("visibilitychange", handlersRef.current.handleVisibilityChange);
        }
        if (handlersRef.current.handleForceSync) {
          window.removeEventListener("forceSync", handlersRef.current.handleForceSync);
        }
        handlersRef.current = { handleVisibilityChange: null, handleForceSync: null };
        engine.stop().catch((error) => logger.error("Failed to stop sync engine:", error));
        setEngineReady(false);
      }
      return;
    }

    let cancelled = false;

    logger.info("Initializing sync engine (calendar route)");

    import("@offline-calendar/sync-polling").then(({ CalDAVTransport }) => {
      if (cancelled || engineRef.current) return;

      const transport = new CalDAVTransport({});
      const engine = new PollingSyncEngine({
        transport,
        repository: repositoryRef.current,
        pollIntervalMs: 30000,
      });

      engineRef.current = engine;
      engine.start().catch((error) => {
        logger.error("Failed to start sync engine:", error);
      });

      const handleVisibilityChange = () => {
        if (document.visibilityState === "visible" && engineRef.current) {
          engineRef.current.forceSync().catch((error) => {
            logger.error("Failed to force sync:", error);
          });
        }
      };

      const handleForceSync = () => {
        if (engineRef.current) {
          engineRef.current.forceSync().catch((error) => {
            logger.error("Failed to force sync:", error);
          });
        }
      };

      handlersRef.current.handleVisibilityChange = handleVisibilityChange;
      handlersRef.current.handleForceSync = handleForceSync;
      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("forceSync", handleForceSync);
      setEngineReady(true);
    }).catch((error) => {
      logger.error("Failed to load CalDAV transport:", error);
    });

    const handleBeforeUnload = () => {
      if (engineRef.current) {
        if (handlersRef.current.handleVisibilityChange) {
          document.removeEventListener("visibilitychange", handlersRef.current.handleVisibilityChange);
        }
        if (handlersRef.current.handleForceSync) {
          window.removeEventListener("forceSync", handlersRef.current.handleForceSync);
        }
        const engine = engineRef.current;
        engineRef.current = null;
        handlersRef.current = { handleVisibilityChange: null, handleForceSync: null };
        engine.stop().catch((error) => logger.error("Failed to stop sync engine:", error));
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      cancelled = true;
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (engineRef.current) {
        if (handlersRef.current.handleVisibilityChange) {
          document.removeEventListener("visibilitychange", handlersRef.current.handleVisibilityChange);
        }
        if (handlersRef.current.handleForceSync) {
          window.removeEventListener("forceSync", handlersRef.current.handleForceSync);
        }
        const engine = engineRef.current;
        engineRef.current = null;
        handlersRef.current = { handleVisibilityChange: null, handleForceSync: null };
        engine.stop().catch((error) => logger.error("Failed to stop sync engine:", error));
      }
    };
  }, [pathname]);

  return (
    <SyncEngineContext.Provider value={engineRef.current}>
      {children}
    </SyncEngineContext.Provider>
  );
}

/**
 * Hook to access the sync engine
 * @throws Error if used outside SyncProvider
 */
export function useSyncEngine(): PollingSyncEngine {
  const engine = useContext(SyncEngineContext);
  if (!engine) {
    throw new Error("useSyncEngine must be used within SyncProvider");
  }
  return engine;
}
