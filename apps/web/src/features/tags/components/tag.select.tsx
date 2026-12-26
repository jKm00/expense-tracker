import React from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Tag, TagAlias } from "../tags.models";
import { tagUtils } from "../tags.utils";
import { TagBadge } from "./tag";

/** Aliases, when loaded, make the tag findable by them too. */
type SelectableTag = Tag & { aliases?: TagAlias[] };

export function TagSelect({
  tags,
  value,
  onChange,
  placeholder,
  className,
  portalContainer,
  id,
}: {
  tags: SelectableTag[];
  value?: Tag[];
  onChange?: (tags: Tag[]) => void;
  placeholder?: string;
  className?: string;
  portalContainer?: React.RefObject<HTMLElement | null>;
  /** Id of the input, for its label. */
  id?: string;
}) {
  const anchor = useComboboxAnchor();

  return (
    <Combobox
      multiple
      autoHighlight
      items={tags}
      value={value}
      filter={(tag: SelectableTag, query) => tagUtils.matchesSearch(tag, query)}
      itemToStringValue={(tag: Tag) => tag.id}
      itemToStringLabel={(tag: Tag) => tag.name}
      isItemEqualToValue={(itemValue: Tag, value: Tag) =>
        itemValue.id === value.id
      }
      onValueChange={onChange}
    >
      <ComboboxChips ref={anchor} className={className ?? "w-full max-w-xs"}>
        <ComboboxValue>
          {(values) =>
            values.map((tag: Tag) => (
              <ComboboxChip key={tag.id}>
                <TagBadge tag={tag}>{tag.name}</TagBadge>
              </ComboboxChip>
            ))
          }
        </ComboboxValue>
        <ComboboxChipsInput id={id} placeholder={placeholder} />
      </ComboboxChips>
      <ComboboxContent anchor={anchor} container={portalContainer}>
        <ComboboxEmpty>No items found.</ComboboxEmpty>
        <ComboboxList>
          {(tag) => (
            <ComboboxItem key={tag.id} value={tag}>
              <TagBadge tag={tag}>{tag.name}</TagBadge>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
