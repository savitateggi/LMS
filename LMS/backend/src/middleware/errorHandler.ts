import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request payload",
        details: err.issues
      }
    });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_SERVER_ERROR", message }
  });
};
