import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { TAG_QUERY_KEY } from "@/features/tags/tags.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { tagsService } from "./tags.service";
import {
  addTagAliasSchema,
  addTagSchema,
  deleteTagAliasSchema,
  deleteTagSchema,
  getTagSchema,
  listTagsSchema,
  updateTagAliasSchema,
  updateTagSchema,
} from "./tags.dtos";
import { REPORT_QUERY_KEY } from "@/features/report/report.queries";

const getTags = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await tagsService.getTags(userId);
  });

const getTag = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const tagId = data.tagId;
    return await tagsService.getTag(userId, tagId);
  });

const listTags = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(listTagsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await tagsService.listTags(userId, data);
  });

const getTagKpis = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await tagsService.getTagKpis(userId);
  });

const addTag = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY])])
  .validator(addTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await tagsService.addTag({
      userId,
      ...data,
    });
  });

const updateTag = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY, PRODUCT_QUERY_KEY, TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(updateTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { tagId, ...updateData } = data;
    return await tagsService.updateTag(userId, tagId, updateData);
  });

const deleteTag = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY, PRODUCT_QUERY_KEY, TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(deleteTagSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { tagId } = data;
    return await tagsService.deleteTag(userId, tagId);
  });

const addTagAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY])])
  .validator(addTagAliasSchema)
  .handler(async ({ context, data }) => {
    return await tagsService.addTagAlias(context.user.id, data.tagId, data.name);
  });

const updateTagAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY])])
  .validator(updateTagAliasSchema)
  .handler(async ({ context, data }) => {
    return await tagsService.updateTagAlias(context.user.id, data.aliasId, data.name);
  });

const deleteTagAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TAG_QUERY_KEY])])
  .validator(deleteTagAliasSchema)
  .handler(async ({ context, data }) => {
    return await tagsService.deleteTagAlias(context.user.id, data.aliasId);
  });

export const tagsController = {
  getTags,
  listTags,
  getTagKpis,
  getTag,
  addTag,
  updateTag,
  deleteTag,
  addTagAlias,
  updateTagAlias,
  deleteTagAlias,
};
