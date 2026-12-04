export interface StructuredLogger {
  info(event: string, meta?: Record<string, unknown>): void;
  warn(event: string, meta?: Record<string, unknown>): void;
  error(event: string, meta?: Record<string, unknown>): void;
}

export function createStructuredLogger(service: string): StructuredLogger {
  const emit = (
    level: "info" | "warn" | "error",
    event: string,
    meta?: Record<string, unknown>
  ) => {
    const payload = JSON.stringify({
      timestamp: new Date().toISOString(),
      level,
      service,
      event,
      ...meta,
    });
    if (level === "error") {
      console.error(payload);
    } else if (level === "warn") {
      console.warn(payload);
    } else {
      console.log(payload);
    }
  };

  return {
    info: (event, meta) => emit("info", event, meta),
    warn: (event, meta) => emit("warn", event, meta),
    error: (event, meta) => emit("error", event, meta),
  };
}

