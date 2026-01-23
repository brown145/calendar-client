import { getLogger } from "@offline-calendar/shared";

/**
 * Leader election using Web Locks API
 * Only the tab that holds the lock is considered the leader
 */
export class WebLockLeader {
  private lockName = "calendar-sync-leader";
  private lock: Lock | null = null;
  private isLeader = false;
  private onLeaderChange?: (isLeader: boolean) => void;
  private lockPromiseResolver: (() => void) | null = null;
  private lockPromise: Promise<void> | null = null;
  private logger = getLogger().child({ feature: "sync", component: "WebLockLeader" });

  constructor(onLeaderChange?: (isLeader: boolean) => void) {
    this.onLeaderChange = onLeaderChange;
  }

  /**
   * Attempt to acquire the leader lock
   */
  async acquire(): Promise<boolean> {
    if (!("locks" in navigator)) {
      this.logger.warn("Web Locks API not supported");
      return false;
    }

    // If we already have a lock, return true
    if (this.isLeader && this.lock) {
      return true;
    }

    try {
      // Check existing locks to see if one is already held
      const locks = await navigator.locks.query();
      const ourLockHeld = locks.held?.some(l => l.name === this.lockName) || false;

      // Create a promise that we can resolve to release the lock
      if (!this.lockPromise) {
        this.lockPromise = new Promise<void>((resolve) => {
          this.lockPromiseResolver = resolve;
        });
      }

      // The callback executes synchronously if the lock is available
      // If not available, it will wait in queue and execute later
      navigator.locks.request(
        this.lockName,
        { ifAvailable: false },
        async (lock) => {
          this.lock = lock;
          this.isLeader = true;
          this.onLeaderChange?.(true);
          // Keep the lock until release() is called
          // Wait for the promise to resolve (which happens in release())
          // Recreate promise if needed (in case it was resolved)
          if (!this.lockPromise || !this.lockPromiseResolver) {
            this.lockPromise = new Promise<void>((resolve) => {
              this.lockPromiseResolver = resolve;
            });
          }
          await this.lockPromise;
        }
      );
      
      // Wait a bit longer if the lock was already held (might need time to release)
      const waitTime = ourLockHeld ? 200 : 50;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      
      // If we get here, the lock request was made
      // The callback will execute (synchronously if available, or later if queued)
      // We return true to indicate the request was made
      // The actual leader status will be set in the callback
      return true;
    } catch (error) {
      this.logger.error("Failed to acquire leader lock", { error });
      return false;
    }
  }

  /**
   * Release the leader lock
   */
  async release(): Promise<void> {
    if (this.lockPromiseResolver) {
      // Resolve the promise to release the lock
      this.lockPromiseResolver();
      this.lockPromiseResolver = null;
      this.lockPromise = null;
    }
    
    if (this.lock) {
      this.isLeader = false;
      this.onLeaderChange?.(false);
      this.lock = null;
    }
  }

  /**
   * Check if this instance is currently the leader
   */
  isCurrentlyLeader(): boolean {
    return this.isLeader;
  }

  /**
   * Check if Web Locks API is available
   */
  static isSupported(): boolean {
    return "locks" in navigator;
  }
}
