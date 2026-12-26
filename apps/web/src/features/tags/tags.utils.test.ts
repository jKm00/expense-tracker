import { describe, expect, it } from "vitest";
import { tagUtils } from "./tags.utils";

describe("tagUtils.matchesSearch", () => {
  const tag = { name: "Groceries", aliases: [{ name: "Middagsmåltid" }] };

  it.each([
    ["groc", true],
    ["MIDDAG", true],
    ["", true],
    ["fuel", false],
  ])("matches %s: %s", (search, expected) => {
    expect(tagUtils.matchesSearch(tag, search)).toBe(expected);
  });
});
