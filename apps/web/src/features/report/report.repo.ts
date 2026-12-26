import { db } from "@/lib/db";
import { and, desc, eq } from "drizzle-orm";
import type { ReportDismissal } from "./report.models";
import { reportInsightDismissals } from "./report.schema";

async function getDismissals(userId: string): Promise<ReportDismissal[]> {
  return await db
    .select({
      kind: reportInsightDismissals.kind,
      subject: reportInsightDismissals.subject,
      name: reportInsightDismissals.name,
    })
    .from(reportInsightDismissals)
    .where(eq(reportInsightDismissals.userId, userId))
    .orderBy(desc(reportInsightDismissals.createdAt));
}

async function saveDismissal(userId: string, dismissal: ReportDismissal) {
  await db
    .insert(reportInsightDismissals)
    .values({ userId, ...dismissal })
    .onConflictDoNothing();
}

async function removeDismissal(
  userId: string,
  { kind, subject }: Pick<ReportDismissal, "kind" | "subject">,
) {
  await db
    .delete(reportInsightDismissals)
    .where(
      and(
        eq(reportInsightDismissals.userId, userId),
        eq(reportInsightDismissals.kind, kind),
        eq(reportInsightDismissals.subject, subject),
      ),
    );
}

export const reportRepo = {
  getDismissals,
  saveDismissal,
  removeDismissal,
};
