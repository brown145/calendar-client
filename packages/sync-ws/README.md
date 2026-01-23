# Sync WebSocket

This package will implement a WebSocket-based sync strategy for the offline calendar application.

## Approach

- **Bidirectional real-time sync**: Both client and server can send messages immediately
- **Server pushes changes**: Server can push changes to clients as they happen
- **Client sends operations**: Client can send operations immediately without polling
- **Leader election**: Only the leader tab maintains the WebSocket connection (using Web Locks API)
- **Forced sync**: Supports forced sync by sending a sync request message to the server

## Benefits

- Lowest latency (bidirectional, persistent connection)
- Most efficient (no HTTP overhead per message)
- Real-time updates in both directions
- Can handle high-frequency updates

## Implementation Notes

- Use WebSocket API for client-side connection
- Server endpoint: `ws://localhost:3001/sync` (WebSocket upgrade)
- Message format: JSON with `{ "type": "...", "payload": {...} }`
- Handle reconnection logic with exponential backoff
- Respect leader election - only leader maintains connection
- Implement heartbeat/ping-pong to detect connection issues
