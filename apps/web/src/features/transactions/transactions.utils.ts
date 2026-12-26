import { RestoreTransactionDTO } from "./transactions.dtos";
import { Entry, FullTransaction, Transaction } from "./transactions.models";

function group(transactions: FullTransaction[]) {
  // Sort transactions by date descending (spread to avoid mutating the cached array)
  const sorted = [...transactions].sort((txA, txB) => {
    return txB.date.localeCompare(txA.date);
  });

  const map = new Map<string, FullTransaction[]>();

  for (const tx of sorted) {
    const key = tx.date.slice(0, 10);
    const bucket = map.get(key) ?? [];
    bucket.push(tx);
    map.set(key, bucket);
  }

  // Sort the groups by date descending
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([, group]) => group);
}



/**
 * What it takes to put this version of the transaction back later (undo).
 * Entries carry no ids: the current ones are replaced.
 */
function toRestoreTransactionDTO(
  transaction: Transaction & {
    entries: (Entry & {
      products: { name: string } | null;
      tags: { id: string }[];
    })[];
  },
): RestoreTransactionDTO {
  return {
    transactionId: transaction.id,
    store: transaction.store,
    description: transaction.description,
    source: transaction.source,
    date: transaction.date,
    needsReview: transaction.needsReview,
    entries: transaction.entries.map((entry) => ({
      product: { id: entry.productId, name: entry.products?.name ?? "" },
      quantity: String(entry.quantity),
      price: String(entry.price),
      type: entry.type,
      tagIds: entry.tags.map((tag) => tag.id),
    })),
  };
}

export const transactionUtils = {
  toRestoreTransactionDTO,
  group,
};
