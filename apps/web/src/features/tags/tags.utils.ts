import { normalizeName } from "@/utils/normalize-name";

function generateRandomHex() {
  const randomColor = Math.floor(Math.random() * 16777215).toString(16);
  return `#${randomColor.padStart(6, "0")}`;
}

/** Whether the search is part of the tag's name or one of its aliases. */
function matchesSearch(
  tag: { name: string; aliases?: { name: string }[] },
  search: string,
) {
  const query = normalizeName(search);
  return [tag, ...(tag.aliases ?? [])].some(({ name }) =>
    normalizeName(name).includes(query),
  );
}

export const tagUtils = {
  generateRandomHex,
  matchesSearch,
};
