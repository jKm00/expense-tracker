import { RequestLogContext } from "./logger.types";
import pino from "pino";

const baseLogger = pino();

type RequestAsyncLocalStorage = import("node:async_hooks").AsyncLocalStorage<RequestLogContext>;

let als: RequestAsyncLocalStorage | undefined;

async function getAsyncLocalStorage() {
  if (!als) {
    const { AsyncLocalStorage } = await import("node:async_hooks");
    als = new AsyncLocalStorage<RequestLogContext>();
  }

  return als;
}

export async function runWithLogContext<T>(
  ctx: RequestLogContext,
  fn: () => T,
): Promise<T> {
  const store = await getAsyncLocalStorage();
  return store.run(ctx, fn);
}

/**
 * Runs work that belongs to the current request but shouldn't shape its log
 * event (e.g. queries re-run by a single-flight mutation): their attributes
 * and expected errors go to a throwaway context instead of the request's.
 */
export async function runWithDetachedLogContext<T>(fn: () => T): Promise<T> {
  const parent = als?.getStore();
  return runWithLogContext(
    {
      requestId: parent?.requestId ?? crypto.randomUUID(),
      sampled: false,
      attrs: {},
    },
    fn,
  );
}

export function getLogger() {
  const ctx = als?.getStore();

  const shouldLogInfo = () => {
    if (!ctx) return true;
    return ctx.sampled;
  };

  return {
    addAttrs(attrs: Record<string, unknown>) {
      if (!ctx) return;
      Object.assign(ctx.attrs, attrs);
    },
    info(message: string, attrs?: Record<string, unknown>) {
      if (!shouldLogInfo()) return;

      baseLogger.info(
        {
          requestId: ctx?.requestId,
          ...ctx?.attrs,
          ...attrs,
        },
        message,
      );
    },
    error(message: string, attrs?: Record<string, unknown>) {
      baseLogger.error(
        {
          requestId: ctx?.requestId,
          ...ctx?.attrs,
          ...attrs,
        },
        message,
      );
    },
  };
}
