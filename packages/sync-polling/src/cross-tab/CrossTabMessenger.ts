import { getLogger } from "@offline-calendar/shared";

/**
 * Cross-tab messaging for sync coordination
 * Uses BroadcastChannel API with localStorage fallback
 */
export class CrossTabMessenger {
  private channelName = "calendar-sync-messages";
  private channel: BroadcastChannel | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private useLocalStorage = false;
  private logger = getLogger().child({ feature: "sync", component: "CrossTabMessenger" });

  constructor() {
    // Try BroadcastChannel first (modern browsers)
    if (typeof BroadcastChannel !== "undefined") {
      try {
        this.channel = new BroadcastChannel(this.channelName);
        this.channel.onmessage = (event) => {
          this.handleMessage(event.data);
        };
        this.channel.onmessageerror = (error) => {
          this.logger.error("BroadcastChannel message error", { error });
        };
      } catch (error) {
        this.logger.warn("BroadcastChannel not available, falling back to localStorage", { error });
        this.useLocalStorage = true;
      }
    } else {
      this.useLocalStorage = true;
    }

    // Fallback to localStorage events
    if (this.useLocalStorage) {
      window.addEventListener("storage", (event) => {
        if (event.key === this.channelName && event.newValue) {
          try {
            const data = JSON.parse(event.newValue);
            this.handleMessage(data);
          } catch (error) {
            this.logger.error("Failed to parse cross-tab message", { error });
          }
        }
      });
    }
  }

  /**
   * Send a message to all tabs
   */
  broadcast(type: string, data?: any): void {
    const message = { type, data, timestamp: Date.now() };

    if (this.channel) {
      this.channel.postMessage(message);
    } else if (this.useLocalStorage) {
      // Use localStorage as fallback
      try {
        // For localStorage, we need to handle the message in the current tab too
        // since storage events only fire in other tabs
        const messageStr = JSON.stringify(message);
        localStorage.setItem(this.channelName, messageStr);
        
        // Handle message in current tab (storage event won't fire for current tab)
        setTimeout(() => {
          this.handleMessage(message);
          // Remove after a short delay to allow other tabs to see it
          setTimeout(() => {
            localStorage.removeItem(this.channelName);
          }, 10);
        }, 0);
      } catch (error) {
        this.logger.error("Failed to broadcast message via localStorage", { error });
      }
    }
  }

  /**
   * Listen for messages of a specific type
   */
  on(type: string, callback: (data: any) => void): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(callback);

    // Return unsubscribe function
    return () => {
      const callbacks = this.listeners.get(type);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  }

  private handleMessage(message: { type: string; data?: any }): void {
    const callbacks = this.listeners.get(message.type);
    if (callbacks) {
      callbacks.forEach((callback) => {
        try {
          callback(message.data);
        } catch (error) {
          this.logger.error("Error in cross-tab message handler", { type: message.type, error });
        }
      });
    }
  }

  /**
   * Cleanup
   */
  destroy(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.listeners.clear();
  }
}
