import { normalizeName } from "@/utils/normalize-name";
import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { ListTagsDTO } from "./tags.dtos";
import { tagsRepo } from "./tags.repo";
import { NewTag, TagKpis, TagPage, UpdateTag } from "./tags.models";

async function getTags(userId: string) {
  const logger = getLogger();
  logger.addAttrs({ tagAction: "getTags" });

  try {
    const tags = await tagsRepo.getAll(userId);
    logger.addAttrs({ tagCount: tags.length });
    return ok(tags);
  } catch (error) {
    return err({
      reason: "UNEXPECTED_DB_ERROR",
      message:
        "Something unexpected happen when trying to fetch tags from the DB",
    });
  }
}

async function listTags(userId: string, input: ListTagsDTO) {
  const logger = getLogger();
  logger.addAttrs({
    tagAction: "listTags",
    tagOffset: input.offset ?? 0,
    tagLimit: input.limit ?? 25,
    tagHasSearch: Boolean(input.search?.trim()),
  });

  try {
    const offset = input.offset ?? 0;
    const limit = input.limit ?? 25;
    const search = input.search?.trim() || undefined;
    const tags = await tagsRepo.getPage({
      userId,
      offset,
      limit: limit + 1,
      search,
    });

    const pageTags = tags.slice(0, limit);
    const hasMore = tags.length > limit;
    logger.addAttrs({ tagPageCount: pageTags.length, tagHasMore: hasMore });

    return ok<TagPage>({
      tags: pageTags,
      hasMore,
      nextOffset: hasMore ? offset + pageTags.length : null,
    });
  } catch (error) {
    return err({
      reason: "UNEXPECTED_DB_ERROR",
      message:
        "Something unexpected happened when trying to fetch paginated tags from the DB",
    });
  }
}

async function getTagKpis(userId: string) {
  const logger = getLogger();
  logger.addAttrs({ tagAction: "getTagKpis" });

  try {
    const { count, totalReferences, mostUsedTagName } = await tagsRepo.getKpis(
      userId,
    );
    logger.addAttrs({ tagTotal: count, tagTotalReferences: totalReferences });

    return ok<TagKpis>({
      count,
      averageReferences: count === 0 ? 0 : Math.round((totalReferences / count) * 100) / 100,
      mostUsedTagName,
    });
  } catch (error) {
    return err({
      reason: "UNEXPECTED_DB_ERROR",
      message:
        "Something unexpected happened when trying to fetch tag kpis from the DB",
    });
  }
}

async function getTag(userId: string, tagId: string) {
  getLogger().addAttrs({ tagAction: "getTag", tagId });

  try {
    const tag = await tagsRepo.getFirst(tagId);
    if (!tag) {
      return err({
        reason: "TAG_NOT_FOUND",
        message: `Tag with id ${tagId} not found`,
      });
    }

    if (tag.userId !== userId) {
      return err({
        reason: "TAG_UNATHORIZED",
        message: `User with id ${userId} does not have access to tag with id ${tagId}`,
      });
    }

    return ok(tag);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR",
      message: `Failed to fetch tag ${tagId} for user ${userId}`,
    });
  }
}

async function getTagByName(userId: string, tagName: string) {
  try {
    const tag = await tagsRepo.getFirstByName(userId, tagName);
    if (!tag) {
      return err({
        reason: "TAG_NOT_FOUND",
        message: `Tag with name ${tagName} not found for user ${userId}`,
      });
    }

    if (tag.userId !== userId) {
      return err({
        reason: "TAG_UNATHORIZED",
        message: `User with id ${userId} does not have access to tag with name ${tagName}`,
      });
    }

    return ok(tag);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR",
      message: `Failed to fetch tag ${tagName} for user ${userId}`,
    });
  }
}

async function addTag(tag: NewTag) {
  const logger = getLogger();
  logger.addAttrs({ tagAction: "addTag" });

  const [foundError] = await getTagByName(tag.userId, tag.name);
  if (foundError && foundError.reason !== "TAG_NOT_FOUND") {
    return err(foundError);
  }

  try {
    const saved = await tagsRepo.save(tag);
    if (saved.length === 0) {
      return err({
        reason: "TAG_NOT_RETURNED",
        message: `No tag returned after saving`,
      });
    }
    logger.addAttrs({ tagId: saved[0].id });
    return ok(saved[0]);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR",
      message: `Failed to save tag ${tag.name} to DB`,
    });
  }
}

async function updateTag(userId: string, tagId: string, data: UpdateTag) {
  getLogger().addAttrs({
    tagAction: "updateTag",
    tagId,
    tagUpdateFields: Object.keys(data),
  });

  const [foundError] = await getTag(userId, tagId);
  if (foundError) {
    return err(foundError);
  }

  if (data.name) {
    const [nameError, existingTag] = await getTagByName(userId, data.name);
    if (!nameError && existingTag && existingTag.id !== tagId) {
      return err({
        reason: "TAG_ALREADY_EXISTS" as const,
        message: `A tag with the name '${data.name}' already exists`,
      });
    }
  }

  try {
    const updated = await tagsRepo.update(tagId, data);
    if (updated.length === 0) {
      return err({
        reason: "TAG_NOT_RETURNED" as const,
        message: `No tag returned after updating`,
      });
    }

    // The new name may have been an alias, which would now be redundant
    if (data.name) {
      const redundantAlias = await tagsRepo.getAliasByNormalizedName(
        tagId,
        normalizeName(data.name),
      );
      if (redundantAlias) {
        await tagsRepo.removeAlias(redundantAlias.id);
      }
    }

    return ok(updated[0]);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR" as const,
      message: `Failed to update tag ${tagId} in DB`,
    });
  }
}

async function deleteTag(userId: string, tagId: string) {
  getLogger().addAttrs({ tagAction: "deleteTag", tagId });

  const [foundError] = await getTag(userId, tagId);
  if (foundError) {
    return err(foundError);
  }

  try {
    const removed = await tagsRepo.remove(tagId);
    if (removed.length === 0) {
      return err({
        reason: "TAG_NOT_RETURNED",
        message: `No tag returned after deleting`,
      });
    }
    return ok(removed);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR",
      message: `Failed to remove tag ${tagId} from DB`,
    });
  }
}

/** Checks that the tag can get an alias with this name; `aliasId` is the alias being renamed. */
async function validateAliasName(
  tag: { id: string; name: string },
  name: string,
  aliasId?: string,
) {
  const normalizedName = normalizeName(name);
  if (!normalizedName) {
    return err({
      reason: "TAG_ALIAS_INVALID" as const,
      message: "Alias must contain at least one letter or number",
    });
  }

  if (normalizedName === normalizeName(tag.name)) {
    return err({
      reason: "TAG_ALIAS_EQUALS_NAME" as const,
      message: "Alias cannot be the same as tag name",
    });
  }

  const existing = await tagsRepo.getAliasByNormalizedName(tag.id, normalizedName);
  if (existing && existing.id !== aliasId) {
    return err({
      reason: "TAG_ALIAS_ALREADY_EXISTS" as const,
      message: "This alias already exists for this tag",
    });
  }

  return ok({ name: name.trim(), normalizedName });
}

/** The alias and its tag, if the tag belongs to the user. */
async function getOwnedAlias(userId: string, aliasId: string) {
  const alias = await tagsRepo.getAlias(aliasId);
  if (!alias) {
    return err({
      reason: "TAG_ALIAS_NOT_FOUND" as const,
      message: "Alias no longer exists",
    });
  }

  const [tagError, tag] = await getTag(userId, alias.tagId);
  if (tagError) {
    return err(tagError);
  }

  return ok({ alias, tag });
}

async function addTagAlias(userId: string, tagId: string, name: string) {
  getLogger().addAttrs({ tagAction: "addTagAlias", tagId });

  const [tagError, tag] = await getTag(userId, tagId);
  if (tagError) {
    return err(tagError);
  }

  try {
    const [nameError, alias] = await validateAliasName(tag, name);
    if (nameError) {
      return err(nameError);
    }

    const saved = await tagsRepo.saveAlias({ tagId, ...alias });
    if (saved.length === 0) {
      return err({
        reason: "TAG_ALIAS_NOT_RETURNED" as const,
        message: "No alias returned after saving",
      });
    }
    return ok(saved[0]);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR" as const,
      message: `Failed to create alias for tag ${tagId}`,
    });
  }
}

async function updateTagAlias(userId: string, aliasId: string, name: string) {
  getLogger().addAttrs({ tagAction: "updateTagAlias", aliasId });

  try {
    const [ownerError, owned] = await getOwnedAlias(userId, aliasId);
    if (ownerError) {
      return err(ownerError);
    }

    const [nameError, alias] = await validateAliasName(owned.tag, name, aliasId);
    if (nameError) {
      return err(nameError);
    }

    const updated = await tagsRepo.updateAlias(aliasId, alias);
    if (updated.length === 0) {
      return err({
        reason: "TAG_ALIAS_NOT_FOUND" as const,
        message: "Alias no longer exists",
      });
    }
    return ok(updated[0]);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR" as const,
      message: `Failed to update alias ${aliasId}`,
    });
  }
}

async function deleteTagAlias(userId: string, aliasId: string) {
  getLogger().addAttrs({ tagAction: "deleteTagAlias", aliasId });

  try {
    const [ownerError] = await getOwnedAlias(userId, aliasId);
    if (ownerError) {
      return err(ownerError);
    }

    const removed = await tagsRepo.removeAlias(aliasId);
    if (removed.length === 0) {
      return err({
        reason: "TAG_ALIAS_NOT_FOUND" as const,
        message: "Alias no longer exists",
      });
    }
    return ok(removed[0]);
  } catch (error) {
    return err({
      reason: "TAG_DB_ERROR" as const,
      message: `Failed to remove alias ${aliasId}`,
    });
  }
}

export const tagsService = {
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
