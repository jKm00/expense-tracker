import { expect, it, vi } from "vitest";
import { dynamodb } from "../src/aws";
import { scanSk, userPk } from "../src/model";
import { getScan } from "../src/repo";

vi.mock("../src/config", () => ({ config: { tableName: () => "scans" } }));
vi.mock("../src/aws", () => ({ dynamodb: { send: vi.fn(async () => ({})) } }));

it("reads the user's latest scan state even immediately after deletion", async () => {
  expect(await getScan("owner", "receipt")).toBeNull();
  expect(dynamodb.send).toHaveBeenCalledWith(expect.objectContaining({
    input: {
      TableName: "scans",
      Key: { pk: userPk("owner"), sk: scanSk("receipt") },
      ConsistentRead: true,
    },
  }));
});
