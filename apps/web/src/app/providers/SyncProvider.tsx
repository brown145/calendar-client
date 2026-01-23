"use client";

import { getLogger } from "@offline-calendar/shared";
import { PollingSyncEngine } from "@offline-calendar/sync-polling";
import React, { createContext, useContext, useEffect, useRef } from "react";
import { useStore } from "./StoreProvider";

const logger = getLogger();

const SyncEngineContext = createContext<PollingSyncEngine | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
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

  // Update ref when repository changes
  useEffect(() => {
    repositoryRef.current = repository;
  }, [repository]);

  useEffect(() => {
    // Only initialize once, even across Strict Mode remounts
    // The ref persists across remounts, so this check prevents re-initialization
    if (engineRef.current) {
      return;
    }

    logger.info("Initializing sync engine");

    // Initialize sync engine with CalDAV transport
    // Use dynamic import to avoid SSR issues
    import("@offline-calendar/sync-polling").then(({ CalDAVTransport }) => {
      // CalDAVTransport now uses HTTP API routes (/api/sync/pull, /api/sync/push)
      // Credentials are handled server-side, no need to pass them here
      logger.info(">> SyncProvider :: initializing CalDAVTransport", {
        windowOrigin: typeof window !== "undefined" ? window.location.origin : "N/A (SSR)",
      });
      
      const transport = new CalDAVTransport({
        // baseUrl is optional - defaults to relative URLs
      });
      
      logger.info(">> SyncProvider :: CalDAVTransport created");

      const engine = new PollingSyncEngine({
        transport,
        repository: repositoryRef.current,
        pollIntervalMs: 30000, // 30 seconds
      });

      engineRef.current = engine;

      // Start the engine
      engine.start().catch((error) => {
        logger.error("Failed to start sync engine:", error);
      });

      // Set up event listeners after engine is created
      const handleVisibilityChange = () => {
        if (document.visibilityState === "visible" && engineRef.current) {
          logger.info("Tab became visible, forcing sync");
          engineRef.current.forceSync().catch((error) => {
            logger.error("Failed to force sync:", error);
          });
        }
      };

      const handleForceSync = () => {
        if (engineRef.current) {
          logger.info("Force sync requested via event");
          engineRef.current.forceSync().catch((error) => {
            logger.error("Failed to force sync:", error);
          });
        }
      };

      handlersRef.current.handleVisibilityChange = handleVisibilityChange;
      handlersRef.current.handleForceSync = handleForceSync;

      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("forceSync", handleForceSync);
    }).catch((error) => {
      logger.error("Failed to load CalDAV transport:", error);
    });


    // Cleanup on page unload (not on component unmount during Strict Mode)
    const handleBeforeUnload = () => {
      if (engineRef.current) {
        logger.info("Page unloading, cleaning up sync engine");
        if (handlersRef.current.handleVisibilityChange) {
          document.removeEventListener("visibilitychange", handlersRef.current.handleVisibilityChange);
        }
        if (handlersRef.current.handleForceSync) {
          window.removeEventListener("forceSync", handlersRef.current.handleForceSync);
        }
        engineRef.current.stop().catch((error) => {
          logger.error("Failed to stop sync engine:", error);
        });
        engineRef.current = null;
        handlersRef.current = {
          handleVisibilityChange: null,
          handleForceSync: null,
        };
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      // Cleanup event listeners on unmount
      // Note: engine persists across Strict Mode remounts via ref
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount, use ref for repository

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
