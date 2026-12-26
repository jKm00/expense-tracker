import { pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "@/features/auth/auth.schema";
import { insightKinds } from "./report.constants";

/** "Worth a look" items the user doesn't want to see again. */
export const reportInsightDismissals = pgTable(
  "report_insight_dismissals",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: insightKinds }).notNull(),
    // What the insight is about, e.g. a store name or product id.
    subject: text("subject").notNull(),
    // What to call it in the list of dismissed items.
    name: text("name"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.kind, table.subject] })],
);
