import { NextResponse } from "next/server";

/**
 * Middleware is now minimal - CalDAV communication happens server-side via /api/sync/* routes
 * This file is kept for potential future middleware needs
 */
export async function middleware() {
  // Pass through all requests
  return NextResponse.next();
}

// No matcher needed - middleware is essentially a no-op now
// If you need to add middleware logic in the future, add a matcher here
