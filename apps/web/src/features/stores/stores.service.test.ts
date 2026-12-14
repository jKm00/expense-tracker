import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./stores.repo", () => ({
  storeRepo: {
    getAliases: vi.fn(),
    getAliasByNormalizedName: vi.fn(),
    getAlias: vi.fn(),
    mergeAliases: vi.fn(),
    removeAlias: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({
  withTransaction: vi.fn(async (callback: (client: unknown) => unknown) =>
    callback("tx-client"),
  ),
}));

vi.mock("../transactions/transactions.service", () => ({
  transactionService: { getStores: vi.fn(), renameStores: vi.fn() },
}));

vi.mock("../shortcuts/shortcuts.service", () => ({
  shortcutService: { renameStores: vi.fn(), getStoreNames: vi.fn() },
}));

vi.mock("../recurring/recurring.service", () => ({
  recurringService: { renameStores: vi.fn(), getStoreNames: vi.fn() },
}));

import { storeService } from "./stores.service";
import { storeRepo } from "./stores.repo";
import { transactionService } from "../transactions/transactions.service";
import { shortcutService } from "../shortcuts/shortcuts.service";
import { recurringService } from "../recurring/recurring.service";

const repo = vi.mocked(storeRepo);
const transactions = vi.mocked(transactionService);
const shortcuts = vi.mocked(shortcutService);

function makeAlias(overrides: Record<string, unknown> = {}) {
  return {
    id: "alias-1",
    userId: "user-1",
    name: "Kiwi 501",
    normalizedName: "kiwi 501",
    storeName: "Kiwi",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  shortcuts.getStoreNames.mockResolvedValue([]);
  vi.mocked(recurringService.getStoreNames).mockResolvedValue([]);
});

describe("storeService", () => {
  describe("getStores", () => {
    it("returns stores with the aliases merged into them", async () => {
      transactions.getStores.mockResolvedValue([
        null,
        [
          { name: "Kiwi", visitCount: 3, lastVisitedAt: null },
          { name: "Rema", visitCount: 1, lastVisitedAt: null },
        ],
      ] as never);
      repo.getAliases.mockResolvedValue([makeAlias()] as never);

      const [error, stores] = await storeService.getStores("user-1");

      expect(error).toBeNull();
      expect(stores?.[0].aliases).toEqual([makeAlias()]);
      expect(stores?.[1].aliases).toEqual([]);
    });

    it("also lists stores only used on shortcuts, recurring items or as alias targets", async () => {
      transactions.getStores.mockResolvedValue([
        null,
        [{ name: "Kiwi", visitCount: 3, lastVisitedAt: null }],
      ] as never);
      shortcuts.getStoreNames.mockResolvedValue(["Kiwi", "Rema"]);
      vi.mocked(recurringService.getStoreNames).mockResolvedValue(["Telia"]);
      repo.getAliases.mockResolvedValue([
        makeAlias({ storeName: "Coop" }),
      ] as never);

      const [error, stores] = await storeService.getStores("user-1");

      expect(error).toBeNull();
      expect(stores?.map((store) => [store.name, store.visitCount])).toEqual([
        ["Kiwi", 3],
        ["Coop", 0],
        ["Rema", 0],
        ["Telia", 0],
      ]);
      expect(stores?.find((store) => store.name === "Coop")?.aliases).toHaveLength(1);
    });

    it("returns STORE_DB_ERROR when stores can't be loaded", async () => {
      transactions.getStores.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as never);

      const [error] = await storeService.getStores("user-1");

      expect(error?.reason).toBe("STORE_DB_ERROR");
    });

    it("returns STORE_DB_ERROR when aliases can't be loaded", async () => {
      transactions.getStores.mockResolvedValue([null, []] as never);
      repo.getAliases.mockRejectedValue(new Error("boom"));

      const [error] = await storeService.getStores("user-1");

      expect(error?.reason).toBe("STORE_DB_ERROR");
    });
  });

  describe("mergeStores", () => {
    it("renames transactions and shortcuts and saves the old names as aliases in one transaction", async () => {
      const [error, data] = await storeService.mergeStores(
        "user-1",
        ["Kiwi 501", "kiwi 123", "Kiwi 501"],
        " Kiwi ",
      );

      expect(error).toBeNull();
      expect(data).toEqual({ name: "Kiwi" });
      expect(transactions.renameStores).toHaveBeenCalledWith(
        "user-1",
        ["Kiwi 501", "kiwi 123"],
        "Kiwi",
        "tx-client",
      );
      expect(shortcuts.renameStores).toHaveBeenCalledWith(
        "user-1",
        ["Kiwi 501", "kiwi 123"],
        "Kiwi",
        "tx-client",
      );
      expect(recurringService.renameStores).toHaveBeenCalledWith(
        "user-1",
        ["Kiwi 501", "kiwi 123"],
        "Kiwi",
        "tx-client",
      );
      expect(repo.mergeAliases).toHaveBeenCalledWith(
        "user-1",
        [
          { name: "Kiwi 501", normalizedName: "kiwi 501" },
          { name: "kiwi 123", normalizedName: "kiwi 123" },
        ],
        ["Kiwi 501", "kiwi 123"],
        "Kiwi",
        "kiwi",
        "tx-client",
      );
    });

    it("renames but adds no alias for a spelling that only differs in case", async () => {
      await storeService.mergeStores("user-1", ["KIWI"], "Kiwi");

      expect(transactions.renameStores).toHaveBeenCalledWith(
        "user-1",
        ["KIWI"],
        "Kiwi",
        "tx-client",
      );
      expect(repo.mergeAliases).toHaveBeenCalledWith(
        "user-1",
        [],
        ["KIWI"],
        "Kiwi",
        "kiwi",
        "tx-client",
      );
    });

    it("rejects a merge with only the target store", async () => {
      const [error] = await storeService.mergeStores("user-1", ["Kiwi"], "Kiwi");

      expect(error?.reason).toBe("STORE_MERGE_NOTHING_TO_MERGE");
      expect(transactions.renameStores).not.toHaveBeenCalled();
    });

    it("rejects an empty target name", async () => {
      const [error] = await storeService.mergeStores("user-1", ["Kiwi 501"], " !! ");

      expect(error?.reason).toBe("STORE_NAME_REQUIRED");
    });

    it("returns STORE_DB_ERROR when any step fails", async () => {
      shortcuts.renameStores.mockRejectedValueOnce(new Error("boom"));

      const [error] = await storeService.mergeStores("user-1", ["Kiwi 501"], "Kiwi");

      expect(error?.reason).toBe("STORE_DB_ERROR");
      expect(repo.mergeAliases).not.toHaveBeenCalled();
    });
  });

  describe("deleteStoreAlias", () => {
    it("removes the user's alias", async () => {
      repo.getAlias.mockResolvedValue(makeAlias() as never);

      const [error] = await storeService.deleteStoreAlias("user-1", "alias-1");

      expect(error).toBeNull();
      expect(repo.removeAlias).toHaveBeenCalledWith("alias-1");
    });

    it("treats another user's alias as not found", async () => {
      repo.getAlias.mockResolvedValue(makeAlias({ userId: "user-2" }) as never);

      const [error] = await storeService.deleteStoreAlias("user-1", "alias-1");

      expect(error?.reason).toBe("STORE_ALIAS_NOT_FOUND");
      expect(repo.removeAlias).not.toHaveBeenCalled();
    });

    it("returns STORE_DB_ERROR when the DB fails", async () => {
      repo.getAlias.mockRejectedValue(new Error("boom"));

      const [error] = await storeService.deleteStoreAlias("user-1", "alias-1");

      expect(error?.reason).toBe("STORE_DB_ERROR");
    });
  });

  describe("resolveStoreName", () => {
    it("returns the merged store name for an alias", async () => {
      repo.getAliasByNormalizedName.mockResolvedValue(makeAlias() as never);

      expect(await storeService.resolveStoreName("user-1", "KIWI 501")).toBe("Kiwi");
      expect(repo.getAliasByNormalizedName).toHaveBeenCalledWith("user-1", "kiwi 501");
    });

    it("keeps the name when it isn't an alias", async () => {
      repo.getAliasByNormalizedName.mockResolvedValue(null as never);

      expect(await storeService.resolveStoreName("user-1", "Rema 1000")).toBe("Rema 1000");
    });

    it("skips the lookup for an empty store", async () => {
      expect(await storeService.resolveStoreName("user-1", null)).toBeNull();
      expect(await storeService.resolveStoreName("user-1", undefined)).toBeUndefined();
      expect(repo.getAliasByNormalizedName).not.toHaveBeenCalled();
    });

    it("keeps the name when the lookup fails", async () => {
      repo.getAliasByNormalizedName.mockRejectedValue(new Error("boom"));

      expect(await storeService.resolveStoreName("user-1", "Kiwi 501")).toBe("Kiwi 501");
    });
  });
});
