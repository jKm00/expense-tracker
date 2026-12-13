import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { optimisticallyUpdate } from "@/lib/tanstack-query/optimistic";
import { Tag } from "../tags/tags.models";
import { transactionQueries } from "./transactions.queries";
import {
  DeleteTransactionDTO,
  NewTransactionDTO,
  UpdateTransactionDTO,
} from "./transactions.dtos";
import { assertOnline } from "@/lib/offline-guard";
import { transactionController } from "./transactions.controller";
import { toast } from "sonner";

function saveTransaction() {
  return useMutation({
    mutationFn: async (data: NewTransactionDTO) => {
      assertOnline();
      return await transactionController.saveTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when saving your transaction. Please try again!",
      );
    },
  });
}

function deleteTransaction() {
  return useMutation({
    mutationFn: async (data: DeleteTransactionDTO) => {
      assertOnline();
      return await transactionController.deleteTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to delete the transaction. Please try again!",
      );
    },
  });
}

function updateTransaction() {
  return useMutation({
    mutationFn: async (data: UpdateTransactionDTO) => {
      assertOnline();
      return await transactionController.updateTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when updating your transaction. Please try again!",
      );
    },
  });
}

type ToggleEntryTagInput = { transactionId: string; entryId: string; tag: Tag };

// Tag toggles update the transaction page optimistically so they feel instant.
function optimisticallyUpdateEntryTags(
  qc: QueryClient,
  { transactionId, entryId }: ToggleEntryTagInput,
  update: (tags: Tag[]) => Tag[],
) {
  return optimisticallyUpdate(
    qc,
    transactionQueries.getTransactionOptions(transactionId).queryKey,
    (transaction) => ({
      ...transaction,
      entries: transaction.entries.map((entry) =>
        entry.id === entryId ? { ...entry, tags: update(entry.tags) } : entry,
      ),
    }),
  );
}

// Tag toggles run one at a time, in click order, so a quick link + unlink
// reaches the server in the order the user clicked. Their optimistic updates
// still apply immediately.
const ENTRY_TAG_MUTATION_SCOPE = { id: "entry-tags" };

function linkTagToEntry() {
  const qc = useQueryClient();

  return useMutation({
    scope: ENTRY_TAG_MUTATION_SCOPE,
    mutationFn: async ({ transactionId, entryId, tag }: ToggleEntryTagInput) => {
      assertOnline();
      return await transactionController.linkTagToEntry({
        data: { transactionId, entryId, tagId: tag.id },
      });
    },
    onMutate: async (input) => ({
      rollback: await optimisticallyUpdateEntryTags(qc, input, (tags) =>
        tags.some((t) => t.id === input.tag.id) ? tags : [...tags, input.tag],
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
        "Something unexpected happened when linking tag to entry. Please try again!",
      );
    },
  });
}

function unlinkTagFromEntry() {
  const qc = useQueryClient();

  return useMutation({
    scope: ENTRY_TAG_MUTATION_SCOPE,
    mutationFn: async ({ transactionId, entryId, tag }: ToggleEntryTagInput) => {
      assertOnline();
      return await transactionController.unlinkTagFromEntry({
        data: { transactionId, entryId, tagId: tag.id },
      });
    },
    onMutate: async (input) => ({
      rollback: await optimisticallyUpdateEntryTags(qc, input, (tags) =>
        tags.filter((t) => t.id !== input.tag.id),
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
        "Something unexpected happened when unlinking tag from entry. Please try again!",
      );
    },
  });
}

export const transactionMutations = {
  saveTransaction,
  deleteTransaction,
  updateTransaction,
  linkTagToEntry,
  unlinkTagFromEntry,
};
