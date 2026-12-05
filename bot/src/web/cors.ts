import type { RequestHandler } from "express";
import { config } from "../config.js";

export function createCors(
  allowedOrigins: string[] = config.web.allowedOrigins,
): RequestHandler {
  return (req, res, next) => {
    const origin = req.headers.origin;

    if (origin && !allowedOrigins.includes(origin)) {
      res.status(403).json({ error: "Origen no permitido" });
      return;
    }

    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type",
      );
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      );
    }

    if (req.method === "OPTIONS") {
      res.status(204).send();
      return;
    }

    next();
  };
}

export const apiCors = createCors();
