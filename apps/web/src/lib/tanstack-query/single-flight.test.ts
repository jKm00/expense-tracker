// @vitest-environment node
import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  getRegisteredSingleFlightQueryClient,
  registerSingleFlightQueryClient,
} from "./single-flight";

describe("registerSingleFlightQueryClient", () => {
  it("never keeps a query client on the server", () => {
    // In the node environment there is no window, like during SSR.
    registerSingleFlightQueryClient(new QueryClient());
    expect(getRegisteredSingleFlightQueryClient()).toBeNull();
  });
});
