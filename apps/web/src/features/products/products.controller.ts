import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { RECURRING_QUERY_KEY } from "@/features/recurring/recurring.queries";
import { SHOPPING_QUERY_KEY } from "@/features/shopping/shopping.queries";
import { SHORTCUT_QUERY_KEY } from "@/features/shortcuts/shortcuts.queries";
import { TAG_QUERY_KEY } from "@/features/tags/tags.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { productService } from "./products.service";
import {
  addProductSchema,
  deleteProductSchema,
  getProductSchema,
  getProductStatsSchema,
  listProductsSchema,
  linkTagSchema,
  updateProductSchema,
  addProductAliasSchema,
  updateProductAliasSchema,
  deleteProductAliasSchema,
  mergeProductsSchema,
  productIdSchema,
} from "./products.dtos";
import { ANALYTICS_PREFERENCES_QUERY_KEY } from "@/features/analytics/analytics.queries";
import { HOME_QUERY_KEY } from "@/features/home/home.queries";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";

const getProducts = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await productService.getProducts(userId);
  });

const getProduct = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getProductSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const productId = data.productId;
    return await productService.getProduct(userId, productId);
  });

const listProducts = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(listProductsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await productService.listProducts(userId, data);
  });

const getProductKpis = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await productService.getProductKpis(userId);
  });

const getProductStats = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getProductStatsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const productId = data.productId;
    return await productService.getProductStats(userId, productId);
  });

const addProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY])])
  .validator(addProductSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const product = data.product;
    const tagIds = data.tagIds;

    return await productService.addProduct({ userId, ...product }, tagIds);
  });

const updateProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, RECURRING_QUERY_KEY, SHORTCUT_QUERY_KEY, SHOPPING_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(updateProductSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { productId, ...rest } = data;

    return await productService.updateProduct(userId, productId, rest);
  });

const deleteProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, RECURRING_QUERY_KEY, SHORTCUT_QUERY_KEY, SHOPPING_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(deleteProductSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { productId } = data;
    return await productService.deleteProduct(userId, productId);
  });

const mergeProducts = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TAG_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, RECURRING_QUERY_KEY, SHORTCUT_QUERY_KEY, SHOPPING_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY, ANALYTICS_PREFERENCES_QUERY_KEY, HOME_QUERY_KEY])])
  .validator(mergeProductsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { sourceProductId, targetProductId, deleteSource } = data;
    return await productService.mergeProducts(userId, sourceProductId, targetProductId, {
      deleteSource,
    });
  });

const restoreProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, RECURRING_QUERY_KEY, SHORTCUT_QUERY_KEY, SHOPPING_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(productIdSchema)
  .handler(async ({ context, data }) => {
    return await productService.restoreProduct(context.user.id, data.productId);
  });

const getProductUsage = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(productIdSchema)
  .handler(async ({ context, data }) => {
    return await productService.getProductUsage(context.user.id, data.productId);
  });

const deleteProductPermanently = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TAG_QUERY_KEY, ANALYTICS_PREFERENCES_QUERY_KEY])])
  .validator(productIdSchema)
  .handler(async ({ context, data }) => {
    return await productService.deleteProductPermanently(context.user.id, data.productId);
  });

const linkTagToProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TAG_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(linkTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { tagId, productId } = data;
    return await productService.linkTagToProduct(userId, productId, tagId);
  });

const unlinkTagFromProduct = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY, TAG_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(linkTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { tagId, productId } = data;
    return await productService.unlinkTagFromProduct(userId, productId, tagId);
  });

const addProductAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY])])
  .validator(addProductAliasSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { productId, name } = data;
    return await productService.addProductAlias(userId, productId, name);
  });

const updateProductAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY])])
  .validator(updateProductAliasSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { aliasId, name } = data;
    return await productService.updateProductAlias(userId, aliasId, name);
  });

const deleteProductAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [PRODUCT_QUERY_KEY])])
  .validator(deleteProductAliasSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { aliasId } = data;
    return await productService.deleteProductAlias(userId, aliasId);
  });

export const productController = {
  getProducts,
  listProducts,
  getProductKpis,
  getProduct,
  getProductStats,
  addProduct,
  updateProduct,
  deleteProduct,
  mergeProducts,
  getProductUsage,
  deleteProductPermanently,
  restoreProduct,
  linkTagToProduct,
  unlinkTagFromProduct,
  addProductAlias,
  updateProductAlias,
  deleteProductAlias,
};
