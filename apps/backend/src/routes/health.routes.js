import { Router } from "express";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const readinessTimeoutMs = 2500;

export function createReadinessHandler(checkDatabase, timeoutMs = readinessTimeoutMs) {
  let activeProbe;

  return async (request, response) => {
    if (!activeProbe) {
      const databaseResult = Promise.resolve()
        .then(checkDatabase)
        .then(() => true, () => false);
      let timer;
      const deadline = new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      });

      activeProbe = Promise.race([databaseResult, deadline]).finally(() => clearTimeout(timer));
      // Reuse the timed-out result until its DB query settles instead of stacking new probes.
      void databaseResult.then(() => { activeProbe = undefined; });
    }

    const ready = await activeProbe;
    response.setHeader("Cache-Control", "no-store");
    return response.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready" });
  };
}

export function createHealthRoutes(checkDatabase) {
  const router = Router();

  router.get("/health", (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    return response.json({
      status: "ok",
      timestamp: new Date().toISOString()
    });
  });

  router.get("/ready", asyncHandler(createReadinessHandler(checkDatabase)));
  return router;
}
