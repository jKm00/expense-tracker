import {
  account,
  session,
  user,
  verification,
} from "@/features/auth/auth.schema";
import {
  integrationEvents,
  integrationRequestLogs,
  integrationTokens,
} from "@/features/integrations/integration.schema";
import {
  productAliases,
  products,
  productTags,
} from "@/features/products/products.schema";
import { homeWidgets } from "@/features/home/home.schema";
import {
  shortcutProducts,
  shortcuts,
} from "@/features/shortcuts/shortcuts.schema";
import { receiptItemMappings } from "@/features/receipt-scanning/receipt-scanning.schema";
import {
  shoppingListItems,
  shoppingLists,
} from "@/features/shopping/shopping.schema";
import { recurring } from "@/features/recurring/recurring.schema";
import { storeAliases } from "@/features/stores/stores.schema";
import { tagAliases, tags } from "@/features/tags/tags.schema";
import {
  entries,
  entryTags,
  transactions,
} from "@/features/transactions/transactions.schema";
import { defineRelations } from "drizzle-orm";

export const relations = defineRelations(
  {
    // Auth
    user,
    session,
    account,
    verification,
    // Product
    products,
    shoppingLists,
    shoppingListItems,
    recurring,
    tags,
    tagAliases,
    productAliases,
    productTags,
    // Integrations
    integrationTokens,
    integrationEvents,
    integrationRequestLogs,
    // Receipt scanning
    receiptItemMappings,
    // Stores
    storeAliases,
    // Transactions
    transactions,
    entries,
    entryTags,
    // Shortcuts
    shortcuts,
    shortcutProducts,
    // Home
    homeWidgets,
  },
  (r) => ({
    user: {
      sessions: r.many.session(),
      accounts: r.many.account(),
      products: r.many.products(),
      shoppingLists: r.many.shoppingLists(),
      tags: r.many.tags(),
      transactions: r.many.transactions(),
      integrationTokens: r.many.integrationTokens(),
      integrationEvents: r.many.integrationEvents(),
      integrationRequestLogs: r.many.integrationRequestLogs(),
      receiptItemMappings: r.many.receiptItemMappings(),
      shortcuts: r.many.shortcuts(),
      homeWidgets: r.many.homeWidgets(),
    },
    session: {
      user: r.one.user({
        from: r.session.userId,
        to: r.user.id,
      }),
    },
    account: {
      user: r.one.user({
        from: r.account.userId,
        to: r.user.id,
      }),
    },
    products: {
      user: r.one.user({
        from: r.products.userId,
        to: r.user.id,
      }),
      recurring: r.many.recurring({
        from: r.products.id,
        to: r.recurring.productId,
      }),
      tags: r.many.tags({
        from: r.products.id.through(r.productTags.productId),
        to: r.tags.id.through(r.productTags.tagId),
      }),
      aliases: r.many.productAliases({
        from: r.products.id,
        to: r.productAliases.productId,
      }),
      entries: r.many.entries({
        from: r.products.id,
        to: r.entries.productId,
      }),
      shoppingListItems: r.many.shoppingListItems({
        from: r.products.id,
        to: r.shoppingListItems.productId,
      }),
      receiptItemMappings: r.many.receiptItemMappings({
        from: r.products.id,
        to: r.receiptItemMappings.productId,
      }),
      shortcuts: r.many.shortcuts({
        from: r.products.id.through(r.shortcutProducts.productId),
        to: r.shortcuts.id.through(r.shortcutProducts.shortcutId),
      }),
    },
    shoppingLists: {
      user: r.one.user({
        from: r.shoppingLists.userId,
        to: r.user.id,
      }),
      items: r.many.shoppingListItems({
        from: r.shoppingLists.id,
        to: r.shoppingListItems.shoppingListId,
      }),
    },
    shoppingListItems: {
      shoppingList: r.one.shoppingLists({
        from: r.shoppingListItems.shoppingListId,
        to: r.shoppingLists.id,
      }),
      product: r.one.products({
        from: r.shoppingListItems.productId,
        to: r.products.id,
      }),
    },
    productAliases: {
      products: r.one.products({
        from: r.productAliases.productId,
        to: r.products.id,
      }),
    },
    recurring: {
      products: r.one.products({
        from: r.recurring.productId,
        to: r.products.id,
      }),
    },
    tagAliases: {
      tag: r.one.tags({
        from: r.tagAliases.tagId,
        to: r.tags.id,
      }),
    },
    tags: {
      user: r.one.user({
        from: r.tags.userId,
        to: r.user.id,
      }),
      aliases: r.many.tagAliases({
        from: r.tags.id,
        to: r.tagAliases.tagId,
      }),
      products: r.many.products({
        from: r.tags.id.through(r.productTags.tagId),
        to: r.products.id.through(r.productTags.productId),
      }),
      entries: r.many.entries({
        from: r.tags.id.through(r.entryTags.tagId),
        to: r.entries.id.through(r.entryTags.entryId),
      }),
    },
    transactions: {
      user: r.one.user({
        from: r.transactions.userId,
        to: r.user.id,
      }),
      entries: r.many.entries({
        from: r.transactions.id,
        to: r.entries.transactionId,
      }),
      integrationEvents: r.many.integrationEvents({
        from: r.transactions.id,
        to: r.integrationEvents.transactionId,
      }),
    },
    integrationTokens: {
      user: r.one.user({
        from: r.integrationTokens.userId,
        to: r.user.id,
      }),
      events: r.many.integrationEvents({
        from: r.integrationTokens.id,
        to: r.integrationEvents.tokenId,
      }),
      requestLogs: r.many.integrationRequestLogs({
        from: r.integrationTokens.id,
        to: r.integrationRequestLogs.tokenId,
      }),
    },
    integrationEvents: {
      user: r.one.user({
        from: r.integrationEvents.userId,
        to: r.user.id,
      }),
      token: r.one.integrationTokens({
        from: r.integrationEvents.tokenId,
        to: r.integrationTokens.id,
      }),
      transaction: r.one.transactions({
        from: r.integrationEvents.transactionId,
        to: r.transactions.id,
      }),
    },
    integrationRequestLogs: {
      user: r.one.user({
        from: r.integrationRequestLogs.userId,
        to: r.user.id,
      }),
      token: r.one.integrationTokens({
        from: r.integrationRequestLogs.tokenId,
        to: r.integrationTokens.id,
      }),
      transaction: r.one.transactions({
        from: r.integrationRequestLogs.transactionId,
        to: r.transactions.id,
      }),
    },
    entries: {
      products: r.one.products({
        from: r.entries.productId,
        to: r.products.id,
      }),
      transactions: r.one.transactions({
        from: r.entries.transactionId,
        to: r.transactions.id,
      }),
      tags: r.many.tags({
        from: r.entries.id.through(r.entryTags.entryId),
        to: r.tags.id.through(r.entryTags.tagId),
      }),
    },
    receiptItemMappings: {
      user: r.one.user({
        from: r.receiptItemMappings.userId,
        to: r.user.id,
      }),
      product: r.one.products({
        from: r.receiptItemMappings.productId,
        to: r.products.id,
      }),
    },
    shortcuts: {
      user: r.one.user({
        from: r.shortcuts.userId,
        to: r.user.id,
      }),
      products: r.many.products({
        from: r.shortcuts.id.through(r.shortcutProducts.shortcutId),
        to: r.products.id.through(r.shortcutProducts.productId),
      }),
    },
    homeWidgets: {
      user: r.one.user({
        from: r.homeWidgets.userId,
        to: r.user.id,
      }),
    },
  }),
);
