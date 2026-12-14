import { assertOnline } from "@/lib/offline-guard";
import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { optimisticallyUpdate } from "@/lib/tanstack-query/optimistic";
import { Tag } from "../tags/tags.models";
import { productQueries } from "./products.queries";
import {
  AddProductAliasDTO,
  AddProductDTO,
  DeleteProductAliasDTO,
  DeleteProductDTO,
  MergeProductsDTO,
  ProductIdDTO,
  UpdateProductAliasDTO,
  UpdateProductDTO,
} from "./products.dtos";
import { productController } from "./products.controller";
import { toast } from "sonner";

function createProduct() {
  return useMutation({
    mutationFn: async (data: AddProductDTO) => {
      assertOnline();
      return await productController.addProduct({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened to save your product. Please try again!",
      );
    },
  });
}

function updateProduct() {
  return useMutation({
    mutationFn: async (data: UpdateProductDTO) => {
      assertOnline();
      return await productController.updateProduct({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to update your product. Please try again!",
      );
    },
  });
}

function deleteProduct() {
  return useMutation({
    mutationFn: async (data: DeleteProductDTO) => {
      assertOnline();
      return await productController.deleteProduct({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to delete your product. Please try again!",
      );
    },
  });
}

function mergeProducts() {
  return useMutation({
    mutationFn: async (data: MergeProductsDTO) => {
      assertOnline();
      return await productController.mergeProducts({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to merge your products. Please try again!",
      );
    },
  });
}

function restoreProduct() {
  return useMutation({
    mutationFn: async (data: ProductIdDTO) => {
      assertOnline();
      return await productController.restoreProduct({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to restore your product. Please try again!",
      );
    },
  });
}

function deleteProductPermanently() {
  return useMutation({
    mutationFn: async (data: ProductIdDTO) => {
      assertOnline();
      return await productController.deleteProductPermanently({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to delete your product. Please try again!",
      );
    },
  });
}

type ToggleProductTagInput = { productId: string; tag: Tag };

// Tag toggles update the product page optimistically so they feel instant.
function optimisticallyUpdateProductTags(
  qc: QueryClient,
  productId: string,
  update: (tags: Tag[]) => Tag[],
) {
  return optimisticallyUpdate(
    qc,
    productQueries.getProductOptions(productId).queryKey,
    (product) => ({ ...product, tags: update(product.tags) }),
  );
}

// Tag toggles run one at a time, in click order, so a quick link + unlink
// reaches the server in the order the user clicked. Their optimistic updates
// still apply immediately.
const PRODUCT_TAG_MUTATION_SCOPE = { id: "product-tags" };

function linkTagToProduct() {
  const qc = useQueryClient();

  return useMutation({
    scope: PRODUCT_TAG_MUTATION_SCOPE,
    mutationFn: async ({ productId, tag }: ToggleProductTagInput) => {
      assertOnline();
      return await productController.linkTagToProduct({
        data: { productId, tagId: tag.id },
      });
    },
    onMutate: async ({ productId, tag }) => ({
      rollback: await optimisticallyUpdateProductTags(qc, productId, (tags) =>
        tags.some((t) => t.id === tag.id) ? tags : [...tags, tag],
      ),
    }),
    onSuccess: ([error], _variables, context) => {
      if (error) {
        context?.rollback();
        toast.error(error.message);
      }
    },
    onError: (_error, _variables, context) => {
      context?.rollback();
      toast.error(
        "Something unexpected happened trying to link tag to product. Please try again!",
      );
    },
  });
}

function unlinkTagFromProduct() {
  const qc = useQueryClient();

  return useMutation({
    scope: PRODUCT_TAG_MUTATION_SCOPE,
    mutationFn: async ({ productId, tag }: ToggleProductTagInput) => {
      assertOnline();
      return await productController.unlinkTagFromProduct({
        data: { productId, tagId: tag.id },
      });
    },
    onMutate: async ({ productId, tag }) => ({
      rollback: await optimisticallyUpdateProductTags(qc, productId, (tags) =>
        tags.filter((t) => t.id !== tag.id),
      ),
    }),
    onSuccess: ([error], _variables, context) => {
      if (error) {
        context?.rollback();
        toast.error(error.message);
      }
    },
    onError: (_error, _variables, context) => {
      context?.rollback();
      toast.error(
        "Something unexpected happened trying to unlink tag from product. Please try again!",
      );
    },
  });
}

function addProductAlias() {
  return useMutation({
    mutationFn: async (data: AddProductAliasDTO) => {
      assertOnline();
      return await productController.addProductAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to add alias. Please try again!",
      );
    },
  });
}

function updateProductAlias() {
  return useMutation({
    mutationFn: async (data: UpdateProductAliasDTO) => {
      assertOnline();
      return await productController.updateProductAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to update alias. Please try again!",
      );
    },
  });
}

function deleteProductAlias() {
  return useMutation({
    mutationFn: async (data: DeleteProductAliasDTO) => {
      assertOnline();
      return await productController.deleteProductAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to delete alias. Please try again!",
      );
    },
  });
}

export const productMutations = {
  createProduct,
  updateProduct,
  deleteProduct,
  mergeProducts,
  deleteProductPermanently,
  restoreProduct,
  linkTagToProduct,
  unlinkTagFromProduct,
  addProductAlias,
  updateProductAlias,
  deleteProductAlias,
};
