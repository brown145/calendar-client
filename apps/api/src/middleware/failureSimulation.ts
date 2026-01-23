import type { Request, Response, NextFunction } from "express";

/**
 * Middleware to simulate network failures
 * Fails 15-25% of requests randomly
 */
export function failureSimulation(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip failure simulation for certain paths (health checks, etc.)
  if (req.path === "/health" || req.path === "/") {
    next();
    return;
  }

  // Random failure rate between 15% and 25%
  const failureRate = 0.15 + Math.random() * 0.1; // 0.15 to 0.25
  const shouldFail = Math.random() < failureRate;

  if (shouldFail) {
    // Randomly choose between different error types
    const errorType = Math.random();
    if (errorType < 0.5) {
      // 50% chance: 500 Internal Server Error
      res.status(500).json({ error: "Simulated server error" });
    } else if (errorType < 0.8) {
      // 30% chance: 503 Service Unavailable
      res.status(503).json({ error: "Simulated service unavailable" });
    } else {
      // 20% chance: Timeout (no response)
      // Just don't call next() - connection will timeout
      return;
    }
  } else {
    next();
  }
}
