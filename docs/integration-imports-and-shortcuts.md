# Integration imports and shortcuts

## Problem

A card payment sends a notification from the phone, and the integration creates a transaction with the right store, date and amount but a placeholder product ("Integration import item"), marked `needsReview`. Running a shortcut afterwards creates a second transaction, so the import has to be deleted by hand.

## Options

| # | Option | Status |
| --- | --- | --- |
| 1 | Running a shortcut fills in a matching unresolved import (same store, maybe same price, last few hours) instead of creating a new transaction. Offer "Log as new instead" when the match is wrong. | Not implemented |
| 2 | "Needs review" list on home, with "Apply shortcut" per transaction and a link to its details page. | Implemented |
| 3 | The import applies a shortcut by itself when the store and exact amount match a fixed-price shortcut. Opt-in per shortcut, since a wrong match goes unnoticed. | Not implemented |
| 4 | Reverse order: shortcut run before paying; the later import attaches to that transaction (same store and amount within a time window) instead of creating a new one. | Not implemented |

Options 1, 3 and 4 can all use the `needsReview` flag and `source = "integration"` that the import already sets.

## What is implemented

- **Home:** a "N transactions need review" button, shown only when there are any. It opens a dialog that lists every transaction with `needsReview = true`. Tapping a row opens its details page (edit manually or scan a receipt); "Apply shortcut" applies a shortcut to it.
- **Transaction details:** an "Apply shortcut" action.
- **Applying a shortcut** (`shortcutService.applyShortcut`) replaces all items with the shortcut's product (quantity 1, no tags) and clears `needsReview`.
  - `source = "integration"`: store, date and amount come from the payment, so only the items change. The price is the transaction's amount; the shortcut's price is ignored and never asked for.
  - Any other source: the store becomes the shortcut's store (kept when the shortcut has none) and the price is the shortcut's price, or asked for when the shortcut has none (prefilled with the current total). The date is kept.
- **Undo** (details page only): the success toast has an Undo action. The page keeps the transaction as it was before the shortcut and sends it back through `restoreTransaction`, which restores the items, store, description and `needsReview`.

## Ideas for later

- Undo from the home review list (the details page has it). The previous version lives only in the page, so Undo is gone after a reload.
- Option 1 is the next step: it removes the extra tap for the common case.
