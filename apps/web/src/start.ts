import { createCsrfMiddleware, createStart } from "@tanstack/react-start";
import { loggingMiddleware } from "./features/logger/logger.middleware";
import { userClockMiddleware } from "./lib/user-clock";

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, loggingMiddleware],
  functionMiddleware: [userClockMiddleware],
}));
