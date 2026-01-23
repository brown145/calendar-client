# Sync SSE (Server-Sent Events)

This package will implement a Server-Sent Events (SSE) based sync strategy for the offline calendar application.

## Approach

- **Server pushes changes**: The server maintains an EventSource connection and pushes changes to the client in real-time
- **Client maintains persistent connection**: The client opens an EventSource connection and listens for server events
- **Leader election**: Only the leader tab maintains the SSE connection (using Web Locks API)
- **Forced sync**: Supports forced sync by reconnecting or requesting an immediate update from the server

## Benefits

- Lower latency than polling (changes arrive immediately)
- More efficient than polling (no repeated requests)
- Server-controlled push model
- Simpler than WebSocket (unidirectional, HTTP-based)

## Implementation Notes

- Use EventSource API for client-side connection
- Server endpoint: `GET /sync/stream` (returns `text/event-stream`)
- Events format: `data: { "type": "change", "change": {...} }`
- Handle reconnection logic with exponential backoff
- Respect leader election - only leader maintains connection
