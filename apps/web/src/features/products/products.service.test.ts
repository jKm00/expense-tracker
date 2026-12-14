import { describe, it, expect, vi, beforeEach } from "vitest";
import { makeProduct, makeTag } from "../__test-fixtures__";

vi.mock("./products.repo", () => ({
  productRepo: {
    getAll: vi.fn(),
    getPage: vi.fn(),
    getKpis: vi.fn(),
    getOne: vi.fn(),
    getAlias: vi.fn(),
    getAliasByNormalizedName: vi.fn(),
    getStats: vi.fn(),
    save: vi.fn(),
    saveAlias: vi.fn(),
    updateAlias: vi.fn(),
    removeAlias: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    softDelete: vi.fn(),
    restore: vi.fn(),
    saveTagLink: vi.fn(),
    removeTagLink: vi.fn(),
    mergeInto: vi.fn(),
  },
}));

vi.mock("@/lib/db", () => ({
  withTransaction: vi.fn(async (callback: (client: unknown) => unknown) =>
    callback("tx-client"),
  ),
}));

vi.mock("../transactions/transactions.service", () => ({
  transactionService: { reassignProduct: vi.fn(), countProductUses: vi.fn() },
}));

vi.mock("../recurring/recurring.service", () => ({
  recurringService: { reassignProduct: vi.fn(), countProductUses: vi.fn() },
}));

vi.mock("../shopping/shopping.service", () => ({
  shoppingService: { reassignProduct: vi.fn(), countProductUses: vi.fn() },
}));

vi.mock("../shortcuts/shortcuts.service", () => ({
  shortcutService: { reassignProduct: vi.fn(), countProductUses: vi.fn() },
}));

vi.mock("../tags/tags.service", () => ({
  tagsService: {
    getTag: vi.fn(),
  },
}));

vi.mock("../analytics/analytics.service", () => ({
  analyticsService: {
    removeExcludedProduct: vi.fn(),
    removeExcludedProductInTransaction: vi.fn(),
  },
}));

vi.mock("../receipt-scanning/receipt-mappings.service", () => ({
  receiptMappingsService: {
    deleteMappingsForProduct: vi.fn(),
    reassignProduct: vi.fn(),
  },
}));

import { productService } from "./products.service";
import { productRepo } from "./products.repo";
import { tagsService } from "../tags/tags.service";
import { transactionService } from "../transactions/transactions.service";
import { recurringService } from "../recurring/recurring.service";
import { shoppingService } from "../shopping/shopping.service";
import { shortcutService } from "../shortcuts/shortcuts.service";
import { receiptMappingsService } from "../receipt-scanning/receipt-mappings.service";
import { analyticsService } from "../analytics/analytics.service";

const mockProductRepo = vi.mocked(productRepo);
const mockTagsService = vi.mocked(tagsService);

beforeEach(() => {
  vi.clearAllMocks();
  mockProductRepo.getAll.mockResolvedValue([] as any);
});

function makeAlias(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "alias-1",
    productId: "product-1",
    name: "Milk",
    normalizedName: "milk",
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
    ...overrides,
  };
}

describe("productService", () => {
  describe("getProducts", () => {
    it("returns ok with products array on success", async () => {
      const products = [
        makeProduct({ aliases: [] }),
        makeProduct({ id: "product-2", aliases: [makeAlias({ id: "alias-2" })] }),
      ];
      mockProductRepo.getAll.mockResolvedValue(products as any);

      const [error, data] = await productService.getProducts("user-1");

      expect(error).toBeNull();
      expect(data).toEqual(products);
    });

    it("returns ok with empty array when user has no products", async () => {
      mockProductRepo.getAll.mockResolvedValue([]);

      const [error, data] = await productService.getProducts("user-1");

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("returns err with UNEXPECTED_DB_ERROR when repo throws", async () => {
      mockProductRepo.getAll.mockRejectedValue(new Error("DB error"));

      const [error, data] = await productService.getProducts("user-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
    });
  });

  describe("getProductKpis", () => {
    it("returns product counts from repo aggregates", async () => {
      mockProductRepo.getKpis.mockResolvedValue({
        total: 12,
        tagged: 7,
        archived: 2,
      } as any);

      const [error, data] = await productService.getProductKpis("user-1");

      expect(error).toBeNull();
      expect(data).toEqual({
        total: 12,
        tagged: 7,
        untagged: 5,
        archived: 2,
      });
    });

    it("returns UNEXPECTED_DB_ERROR when repo throws", async () => {
      mockProductRepo.getKpis.mockRejectedValue(new Error("DB error"));

      const [error, data] = await productService.getProductKpis("user-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
    });
  });

  describe("listProducts", () => {
    it("returns a trimmed page with hasMore and nextOffset", async () => {
      const products = [
        makeProduct({ id: "product-1", aliases: [] }),
        makeProduct({ id: "product-2", aliases: [] }),
        makeProduct({ id: "product-3", aliases: [] }),
      ];
      mockProductRepo.getPage.mockResolvedValue(products as any);

      const [error, data] = await productService.listProducts("user-1", {
        offset: 10,
        limit: 2,
        group: "tagged",
        search: " melk ",
      });

      expect(error).toBeNull();
      expect(data).toEqual({
        products: products.slice(0, 2),
        hasMore: true,
        nextOffset: 12,
      });
      expect(mockProductRepo.getPage).toHaveBeenCalledWith({
        userId: "user-1",
        offset: 10,
        limit: 3,
        group: "tagged",
        search: "melk",
      });
    });

    it("passes the archived group to the repo", async () => {
      mockProductRepo.getPage.mockResolvedValue([] as any);

      await productService.listProducts("user-1", { group: "archived" });

      expect(mockProductRepo.getPage).toHaveBeenCalledWith(
        expect.objectContaining({ group: "archived" }),
      );
    });

    it("returns an empty page without nextOffset when repo returns no results", async () => {
      mockProductRepo.getPage.mockResolvedValue([] as any);

      const [error, data] = await productService.listProducts("user-1", {
        offset: 0,
        limit: 25,
      });

      expect(error).toBeNull();
      expect(data).toEqual({
        products: [],
        hasMore: false,
        nextOffset: null,
      });
    });

    it("returns UNEXPECTED_DB_ERROR when repo throws", async () => {
      mockProductRepo.getPage.mockRejectedValue(new Error("DB error"));

      const [error, data] = await productService.listProducts("user-1", {
        offset: 0,
        limit: 25,
      });

      expect(data).toBeNull();
      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
    });
  });

  describe("getProduct", () => {
    it("returns ok with product when found and owned", async () => {
      const product = makeProduct({ aliases: [] });
      mockProductRepo.getOne.mockResolvedValue(product as any);

      const [error, data] = await productService.getProduct("user-1", "product-1");

      expect(error).toBeNull();
      expect(data).toEqual(product);
    });

    it("returns err with PRODUCT_NOT_FOUND when repo returns null", async () => {
      mockProductRepo.getOne.mockResolvedValue(undefined);

      const [error, data] = await productService.getProduct("user-1", "product-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("PRODUCT_NOT_FOUND");
    });

    it("returns err with PRODUCT_UNAUTHORIZED when userId doesn't match", async () => {
      const product = makeProduct({ userId: "other-user", aliases: [] });
      mockProductRepo.getOne.mockResolvedValue(product as any);

      const [error, data] = await productService.getProduct("user-1", "product-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("PRODUCT_UNAUTHORIZED");
    });

    it("returns err with PRODUCT_DB_ERROR when repo throws", async () => {
      mockProductRepo.getOne.mockRejectedValue(new Error("DB error"));

      const [error, data] = await productService.getProduct("user-1", "product-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("PRODUCT_DB_ERROR");
    });
  });

  describe("getProductStats", () => {
    it("returns ok with stats when product exists and repo succeeds", async () => {
      const product = makeProduct({ aliases: [] });
      const stats = {
        purchaseCount: 3,
        totalQuantity: 6,
        totalSpent: "120.50",
        totalIncome: "10.00",
        lastPurchasedAt: new Date("2024-02-15"),
      };

      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getStats.mockResolvedValue(stats as any);

      const [error, data] = await productService.getProductStats(
        "user-1",
        "product-1",
      );

      expect(error).toBeNull();
      expect(data).toEqual(stats);
      expect(mockProductRepo.getStats).toHaveBeenCalledWith("product-1");
    });

    it("returns err early when getProduct fails", async () => {
      mockProductRepo.getOne.mockResolvedValue(undefined);

      const [error, data] = await productService.getProductStats(
        "user-1",
        "product-1",
      );

      expect(data).toBeNull();
      expect(error?.reason).toBe("PRODUCT_NOT_FOUND");
      expect(mockProductRepo.getStats).not.toHaveBeenCalled();
    });
  });

  describe("addProduct", () => {
    it("returns ok with saved product", async () => {
      const product = makeProduct({ aliases: [] });
      mockProductRepo.save.mockResolvedValue([product] as any);

      const [error, data] = await productService.addProduct({
        userId: "user-1",
        name: "Milk",
      });

      expect(error).toBeNull();
      expect(data).toEqual(product);
    });

    it("reuses an existing active product with the same normalized name", async () => {
      const existing = makeProduct({
        id: "product-existing",
        name: "MÍLK!",
        aliases: [],
        createdAt: new Date("2024-01-01"),
      });
      mockProductRepo.getAll.mockResolvedValue([existing] as any);

      const [error, data] = await productService.addProduct({
        userId: "user-1",
        name: " milk ",
      });

      expect(error).toBeNull();
      expect(data).toEqual(existing);
      expect(mockProductRepo.save).not.toHaveBeenCalled();
    });

    it("reuses the oldest existing active product matching an alias", async () => {
      const newer = makeProduct({
        id: "product-newer",
        name: "Newer product",
        aliases: [makeAlias({ id: "alias-newer", productId: "product-newer", normalizedName: "milk" })],
        createdAt: new Date("2024-02-01"),
      });
      const oldest = makeProduct({
        id: "product-oldest",
        name: "Oldest product",
        aliases: [makeAlias({ id: "alias-oldest", productId: "product-oldest", normalizedName: "milk" })],
        createdAt: new Date("2024-01-01"),
      });
      mockProductRepo.getAll.mockResolvedValue([newer, oldest] as any);

      const [error, data] = await productService.addProduct({
        userId: "user-1",
        name: "Milk",
      });

      expect(error).toBeNull();
      expect(data).toEqual(oldest);
      expect(mockProductRepo.save).not.toHaveBeenCalled();
    });

    it("links missing tags when reusing an existing product", async () => {
      const existing = makeProduct({
        id: "product-existing",
        aliases: [],
        tags: [makeTag({ id: "tag-existing" })],
      });
      mockProductRepo.getAll.mockResolvedValue([existing] as any);
      mockProductRepo.getOne.mockResolvedValue(existing as any);
      mockTagsService.getTag.mockResolvedValue([null, makeTag({ id: "tag-new" })] as any);
      mockProductRepo.saveTagLink.mockResolvedValue([{}] as any);

      const [error, data] = await productService.addProduct(
        {
          userId: "user-1",
          name: "Milk",
        },
        ["tag-existing", "tag-new", "tag-new"],
      );

      expect(error).toBeNull();
      expect(data).toEqual(existing);
      expect(mockProductRepo.saveTagLink).toHaveBeenCalledTimes(1);
      expect(mockProductRepo.saveTagLink).toHaveBeenCalledWith("product-existing", "tag-new");
    });

    it("returns err with PRODUCT_NOT_RETURNED when repo save returns empty array", async () => {
      mockProductRepo.save.mockResolvedValue([]);

      const [error] = await productService.addProduct({
        userId: "user-1",
        name: "Milk",
      });

      expect(error?.reason).toBe("PRODUCT_NOT_RETURNED");
    });
  });

  describe("updateProduct", () => {
    it("returns ok with updated product on success", async () => {
      const product = makeProduct({ aliases: [] });
      const updated = makeProduct({ name: "Updated Milk", aliases: [] });
      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.update.mockResolvedValue([updated] as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(undefined);

      const [error, data] = await productService.updateProduct("user-1", "product-1", {
        name: "Updated Milk",
      });

      expect(error).toBeNull();
      expect(data).toEqual(updated);
    });

    it("blocks rename when the new name matches another active product alias", async () => {
      const product = makeProduct({ id: "product-1", aliases: [] });
      const conflict = makeProduct({
        id: "product-2",
        name: "Other product",
        aliases: [makeAlias({ id: "alias-2", productId: "product-2", normalizedName: "whole milk" })],
      });
      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getAll.mockResolvedValue([product, conflict] as any);

      const [error] = await productService.updateProduct("user-1", "product-1", {
        name: "Whole Milk",
      });

      expect(error?.reason).toBe("PRODUCT_NAME_ALREADY_EXISTS");
      expect(mockProductRepo.update).not.toHaveBeenCalled();
    });

    it("removes matching alias when canonical rename collides", async () => {
      const product = makeProduct({ aliases: [] });
      const updated = makeProduct({ name: "Whole Milk", aliases: [] });
      const alias = makeAlias({
        id: "alias-2",
        productId: "product-1",
        name: "Whole Milk",
        normalizedName: "whole milk",
      });

      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getAll.mockResolvedValue([product] as any);
      mockProductRepo.update.mockResolvedValue([updated] as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(alias as any);
      mockProductRepo.removeAlias.mockResolvedValue([alias] as any);

      const [error] = await productService.updateProduct("user-1", "product-1", {
        name: "Whole Milk",
      });

      expect(error).toBeNull();
      expect(mockProductRepo.removeAlias).toHaveBeenCalledWith("alias-2");
    });
  });

  describe("addProductAlias", () => {
    it("returns ok when alias is added", async () => {
      const product = makeProduct({ name: "Milk", aliases: [] });
      const alias = makeAlias({ id: "alias-2", name: "Skim Milk", normalizedName: "skim milk" });

      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(undefined);
      mockProductRepo.saveAlias.mockResolvedValue([alias] as any);

      const [error, data] = await productService.addProductAlias(
        "user-1",
        "product-1",
        "Skim Milk",
      );

      expect(error).toBeNull();
      expect(data).toEqual(alias);
    });

    it("allows alias creation when another product has the same alias", async () => {
      const product = makeProduct({ id: "product-1", name: "Milk", aliases: [] });
      const conflict = makeProduct({
        id: "product-2",
        name: "Grandiosa",
        aliases: [makeAlias({ id: "alias-existing", productId: "product-2", normalizedName: "pizza" })],
      });
      const alias = makeAlias({ id: "alias-2", name: "Pizza", normalizedName: "pizza" });

      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(undefined);
      mockProductRepo.getAll.mockResolvedValue([product, conflict] as any);
      mockProductRepo.saveAlias.mockResolvedValue([alias] as any);

      const [error, data] = await productService.addProductAlias(
        "user-1",
        "product-1",
        "pizza",
      );

      expect(error).toBeNull();
      expect(data).toEqual(alias);
      expect(mockProductRepo.getAll).not.toHaveBeenCalled();
    });

    it("returns PRODUCT_ALIAS_EQUALS_CANONICAL when alias matches canonical", async () => {
      const product = makeProduct({ name: "Milk", aliases: [] });
      mockProductRepo.getOne.mockResolvedValue(product as any);

      const [error] = await productService.addProductAlias(
        "user-1",
        "product-1",
        " milk ",
      );

      expect(error?.reason).toBe("PRODUCT_ALIAS_EQUALS_CANONICAL");
    });
  });

  describe("updateProductAlias", () => {
    it("returns PRODUCT_ALIAS_NOT_FOUND when alias is missing", async () => {
      mockProductRepo.getAlias.mockResolvedValue(undefined);

      const [error] = await productService.updateProductAlias(
        "user-1",
        "alias-missing",
        "Skim Milk",
      );

      expect(error?.reason).toBe("PRODUCT_ALIAS_NOT_FOUND");
    });

    it("returns PRODUCT_UNAUTHORIZED when alias belongs to other user", async () => {
      mockProductRepo.getAlias.mockResolvedValue(makeAlias() as any);
      mockProductRepo.getOne.mockResolvedValue(
        makeProduct({ userId: "other-user", aliases: [] }) as any,
      );

      const [error] = await productService.updateProductAlias(
        "user-1",
        "alias-1",
        "Skim Milk",
      );

      expect(error?.reason).toBe("PRODUCT_UNAUTHORIZED");
    });

    it("updates alias when valid", async () => {
      const alias = makeAlias({ id: "alias-1", name: "Whole Milk", normalizedName: "whole milk" });
      const updatedAlias = makeAlias({ id: "alias-1", name: "Skim Milk", normalizedName: "skim milk" });

      mockProductRepo.getAlias.mockResolvedValue(alias as any);
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(undefined);
      mockProductRepo.updateAlias.mockResolvedValue([updatedAlias] as any);

      const [error, data] = await productService.updateProductAlias(
        "user-1",
        "alias-1",
        "Skim Milk",
      );

      expect(error).toBeNull();
      expect(data).toEqual(updatedAlias);
    });

    it("allows alias update when another product has the same alias", async () => {
      const alias = makeAlias({ id: "alias-1", name: "Whole Milk", normalizedName: "whole milk" });
      const product = makeProduct({ id: "product-1", aliases: [alias] });
      const conflict = makeProduct({
        id: "product-2",
        name: "Grandiosa",
        aliases: [makeAlias({ id: "alias-2", productId: "product-2", normalizedName: "pizza" })],
      });
      const updatedAlias = makeAlias({ id: "alias-1", name: "Pizza", normalizedName: "pizza" });

      mockProductRepo.getAlias.mockResolvedValue(alias as any);
      mockProductRepo.getOne.mockResolvedValue(product as any);
      mockProductRepo.getAliasByNormalizedName.mockResolvedValue(undefined);
      mockProductRepo.getAll.mockResolvedValue([product, conflict] as any);
      mockProductRepo.updateAlias.mockResolvedValue([updatedAlias] as any);

      const [error, data] = await productService.updateProductAlias(
        "user-1",
        "alias-1",
        "Pizza",
      );

      expect(error).toBeNull();
      expect(data).toEqual(updatedAlias);
      expect(mockProductRepo.getAll).not.toHaveBeenCalled();
    });
  });

  describe("deleteProductAlias", () => {
    it("returns PRODUCT_ALIAS_NOT_FOUND when alias is missing", async () => {
      mockProductRepo.getAlias.mockResolvedValue(undefined);

      const [error] = await productService.deleteProductAlias(
        "user-1",
        "alias-missing",
      );

      expect(error?.reason).toBe("PRODUCT_ALIAS_NOT_FOUND");
    });

    it("deletes alias for owner", async () => {
      mockProductRepo.getAlias.mockResolvedValue(makeAlias() as any);
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);
      mockProductRepo.removeAlias.mockResolvedValue([makeAlias()] as any);

      const [error, data] = await productService.deleteProductAlias(
        "user-1",
        "alias-1",
      );

      expect(error).toBeNull();
      expect(data?.success).toBe(true);
    });
  });

  describe("linkTagToProduct", () => {
    it("returns ok when product and tag are accessible", async () => {
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);
      mockTagsService.getTag.mockResolvedValue([null, makeTag()] as any);
      mockProductRepo.saveTagLink.mockResolvedValue([{}] as any);

      const [error, data] = await productService.linkTagToProduct(
        "user-1",
        "product-1",
        "tag-1",
      );

      expect(error).toBeNull();
      expect(data?.success).toBe(true);
    });
  });

  describe("unlinkTagFromProduct", () => {
    it("returns ok when product-tag link is removed", async () => {
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);
      mockProductRepo.removeTagLink.mockResolvedValue([{}] as any);

      const [error, data] = await productService.unlinkTagFromProduct(
        "user-1",
        "product-1",
        "tag-1",
      );

      expect(error).toBeNull();
      expect(data?.success).toBe(true);
    });
  });

  describe("mergeProducts", () => {
    const source = makeProduct({ id: "source", name: "Lewis Monster", aliases: [] });
    const target = makeProduct({ id: "target", name: "Monster", aliases: [] });

    function mockOwned(...products: ReturnType<typeof makeProduct>[]) {
      mockProductRepo.getOne.mockImplementation(
        async (id: string) => products.find((p) => p.id === id) as any,
      );
    }

    it("moves every reference to the target in one transaction and keeps the old name as an alias", async () => {
      mockOwned(source, target);

      const [error, data] = await productService.mergeProducts("user-1", "source", "target");

      expect(error).toBeNull();
      expect(data).toEqual({ target, skippedAliasNames: [] });
      for (const service of [
        transactionService,
        recurringService,
        shoppingService,
        shortcutService,
        receiptMappingsService,
      ]) {
        expect(vi.mocked(service.reassignProduct)).toHaveBeenCalledWith(
          "source",
          "target",
          "tx-client",
        );
      }
      expect(analyticsService.removeExcludedProductInTransaction).toHaveBeenCalledWith(
        "user-1",
        "source",
        "tx-client",
      );
      expect(mockProductRepo.mergeInto).toHaveBeenCalledWith(
        "source",
        { id: "target", normalizedName: "monster" },
        { name: "Lewis Monster", normalizedName: "lewis monster" },
        [],
        false,
        "tx-client",
      );
    });

    it("adds no alias when both products have the same name", async () => {
      mockOwned(source, makeProduct({ ...target, name: "lewis monster!" }));

      await productService.mergeProducts("user-1", "source", "target");

      expect(mockProductRepo.mergeInto).toHaveBeenCalledWith(
        "source",
        expect.anything(),
        null,
        [],
        false,
        "tx-client",
      );
    });

    it("rejects merging a product into itself", async () => {
      const [error] = await productService.mergeProducts("user-1", "source", "source");

      expect(error?.reason).toBe("PRODUCT_MERGE_SAME_PRODUCT");
      expect(mockProductRepo.mergeInto).not.toHaveBeenCalled();
    });

    it("rejects another user's product", async () => {
      mockOwned(source, makeProduct({ ...target, userId: "user-2" }));

      const [error] = await productService.mergeProducts("user-1", "source", "target");

      expect(error?.reason).toBe("PRODUCT_UNAUTHORIZED");
      expect(transactionService.reassignProduct).not.toHaveBeenCalled();
    });

    it("merges an archived product, moving its past purchases", async () => {
      mockOwned(makeProduct({ ...source, deletedAt: new Date() }), target);

      const [error] = await productService.mergeProducts("user-1", "source", "target");

      expect(error).toBeNull();
      expect(transactionService.reassignProduct).toHaveBeenCalledWith(
        "source",
        "target",
        "tx-client",
      );
    });

    it("keeps names another active product uses with the source", async () => {
      const archivedMilk = makeProduct({
        id: "source",
        name: "Milk",
        deletedAt: new Date(),
        aliases: [
          makeAlias({ id: "alias-a", productId: "source", name: "Melk lett", normalizedName: "melk lett" }),
          makeAlias({ id: "alias-b", productId: "source", name: "Lettmelk", normalizedName: "lettmelk" }),
        ],
      });
      const melk = makeProduct({ id: "target", name: "Melk", aliases: [] });
      mockOwned(archivedMilk, melk);
      mockProductRepo.getAll.mockResolvedValue([
        melk,
        makeProduct({ id: "other", name: "Milk", aliases: [] }),
        makeProduct({
          id: "other-2",
          name: "Skummet",
          aliases: [makeAlias({ name: "Lettmelk", normalizedName: "lettmelk" })],
        }),
      ] as any);

      const [error, data] = await productService.mergeProducts("user-1", "source", "target");

      expect(error).toBeNull();
      expect(data?.skippedAliasNames).toEqual(["Milk", "Lettmelk"]);
      expect(mockProductRepo.mergeInto).toHaveBeenCalledWith(
        "source",
        { id: "target", normalizedName: "melk" },
        null,
        ["alias-b"],
        false,
        "tx-client",
      );
    });

    it("deletes the source for good when asked", async () => {
      mockOwned(makeProduct({ ...source, deletedAt: new Date() }), target);

      const [error] = await productService.mergeProducts("user-1", "source", "target", {
        deleteSource: true,
      });

      expect(error).toBeNull();
      expect(mockProductRepo.mergeInto).toHaveBeenCalledWith(
        "source",
        expect.anything(),
        expect.anything(),
        [],
        true,
        "tx-client",
      );
    });

    it("rejects merging into an archived product", async () => {
      mockOwned(source, makeProduct({ ...target, deletedAt: new Date() }));

      const [error] = await productService.mergeProducts("user-1", "source", "target");

      expect(error?.reason).toBe("PRODUCT_NOT_FOUND");
      expect(transactionService.reassignProduct).not.toHaveBeenCalled();
    });

    it("returns UNEXPECTED_DB_ERROR when any step fails", async () => {
      mockOwned(source, target);
      vi.mocked(shoppingService.reassignProduct).mockRejectedValueOnce(new Error("boom"));

      const [error] = await productService.mergeProducts("user-1", "source", "target");

      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
      expect(mockProductRepo.mergeInto).not.toHaveBeenCalled();
    });
  });

  describe("deleteProductPermanently", () => {
    const archived = makeProduct({ id: "product-1", deletedAt: new Date(), aliases: [] });

    function mockUses(counts: { transactions?: number; recurring?: number; shopping?: number; shortcuts?: number }) {
      vi.mocked(transactionService.countProductUses).mockResolvedValue(counts.transactions ?? 0);
      vi.mocked(recurringService.countProductUses).mockResolvedValue(counts.recurring ?? 0);
      vi.mocked(shoppingService.countProductUses).mockResolvedValue(counts.shopping ?? 0);
      vi.mocked(shortcutService.countProductUses).mockResolvedValue(counts.shortcuts ?? 0);
    }

    it("deletes an archived product nothing uses", async () => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockUses({});

      const [error] = await productService.deleteProductPermanently("user-1", "product-1");

      expect(error).toBeNull();
      expect(mockProductRepo.remove).toHaveBeenCalledWith("product-1");
    });

    it.each([
      ["transactions", { transactions: 3 }],
      ["recurring items", { recurring: 1 }],
      ["shopping list items", { shopping: 1 }],
      ["shortcuts", { shortcuts: 1 }],
    ])("refuses while %s still use it", async (_name, counts) => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockUses(counts);

      const [error] = await productService.deleteProductPermanently("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_IN_USE");
      expect(mockProductRepo.remove).not.toHaveBeenCalled();
    });

    it("refuses an active product", async () => {
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);

      const [error] = await productService.deleteProductPermanently("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_NOT_ARCHIVED");
      expect(mockProductRepo.remove).not.toHaveBeenCalled();
    });

    it("refuses another user's product", async () => {
      mockProductRepo.getOne.mockResolvedValue(
        makeProduct({ ...archived, userId: "user-2" }) as any,
      );

      const [error] = await productService.deleteProductPermanently("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_UNAUTHORIZED");
      expect(mockProductRepo.remove).not.toHaveBeenCalled();
    });

    it("refuses when usage can't be checked", async () => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockUses({});
      vi.mocked(shortcutService.countProductUses).mockRejectedValue(new Error("boom"));

      const [error] = await productService.deleteProductPermanently("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_DB_ERROR");
      expect(mockProductRepo.remove).not.toHaveBeenCalled();
    });
  });

  describe("getProductUsage", () => {
    it("returns the counts and their total", async () => {
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);
      vi.mocked(transactionService.countProductUses).mockResolvedValue(4);
      vi.mocked(recurringService.countProductUses).mockResolvedValue(1);
      vi.mocked(shoppingService.countProductUses).mockResolvedValue(0);
      vi.mocked(shortcutService.countProductUses).mockResolvedValue(2);

      const [error, usage] = await productService.getProductUsage("user-1", "product-1");

      expect(error).toBeNull();
      expect(usage).toEqual({
        transactions: 4,
        recurring: 1,
        shoppingListItems: 0,
        shortcuts: 2,
        total: 7,
      });
    });
  });

  describe("restoreProduct", () => {
    const archived = makeProduct({
      id: "product-1",
      name: "Lewis Monster",
      deletedAt: new Date(),
      aliases: [makeAlias({ name: "Lewis", normalizedName: "lewis" })],
    });

    it("restores an archived product", async () => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockProductRepo.getAll.mockResolvedValue([]);
      mockProductRepo.restore.mockResolvedValue([{ ...archived, deletedAt: null }] as any);

      const [error] = await productService.restoreProduct("user-1", "product-1");

      expect(error).toBeNull();
      expect(mockProductRepo.restore).toHaveBeenCalledWith("product-1");
    });

    it("refuses when an active product uses one of its aliases", async () => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockProductRepo.getAll.mockResolvedValue([
        makeProduct({ id: "product-2", name: "Lewis", aliases: [] }),
      ] as any);

      const [error] = await productService.restoreProduct("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_NAME_ALREADY_EXISTS");
      expect(error).toMatchObject({ conflictingProduct: { id: "product-2", name: "Lewis" } });
      expect(mockProductRepo.restore).not.toHaveBeenCalled();
    });

    it("refuses a product that isn't archived", async () => {
      mockProductRepo.getOne.mockResolvedValue(makeProduct({ aliases: [] }) as any);

      const [error] = await productService.restoreProduct("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_NOT_ARCHIVED");
      expect(mockProductRepo.restore).not.toHaveBeenCalled();
    });

    it("returns PRODUCT_DB_ERROR when restoring fails", async () => {
      mockProductRepo.getOne.mockResolvedValue(archived as any);
      mockProductRepo.getAll.mockResolvedValue([]);
      mockProductRepo.restore.mockRejectedValue(new Error("boom"));

      const [error] = await productService.restoreProduct("user-1", "product-1");

      expect(error?.reason).toBe("PRODUCT_DB_ERROR");
    });
  });
});
