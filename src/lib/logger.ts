/**
 * Minimal structured logger. Swap the transport later (e.g. pino + a log
 * drain) without changing call sites — every log call goes through here,
 * never console.log directly in feature code.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogFields {
  [key: string]: unknown;
}

const SECRET_KEY_PATTERN = /(key|token|secret|password|credential|authorization|cookie|email)/i;
const MAX_DEPTH = 5;

function redactValue(value: unknown, depth: number): unknown {
  if (depth >= MAX_DEPTH || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  if (value instanceof Date) return value;
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    out[key] = SECRET_KEY_PATTERN.test(key) ? "[redacted]" : redactValue(inner, depth + 1);
  }
  return out;
}

function redact(fields?: LogFields): LogFields | undefined {
  if (!fields) return fields;
  return redactValue(fields, 0) as LogFields;
}

function log(level: LogLevel, message: string, fields?: LogFields) {
  const entry = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...redact(fields),
  };

  const method = level === "debug" ? "log" : level;
  console[method](JSON.stringify(entry));
}

export const logger = {
  debug: (message: string, fields?: LogFields) => log("debug", message, fields),
  info: (message: string, fields?: LogFields) => log("info", message, fields),
  warn: (message: string, fields?: LogFields) => log("warn", message, fields),
  error: (message: string, fields?: LogFields) => log("error", message, fields),
};
