import { env } from "@/config/env";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { relations } from "./relations";

function createDb(databaseUrl: string) {
  return drizzle(databaseUrl, { schema, relations });
}

export type Database = ReturnType<typeof createDb>;

export const db = createDb(env.DATABASE_URL);

/** The db or an open transaction, so repo calls can join a caller's transaction. */
export type DbClient = Database;

/** Runs the callback in one DB transaction; a throw rolls everything back. */
export async function withTransaction<T>(callback: (client: DbClient) => Promise<T>) {
  return await db.transaction(async (tx) => callback(tx as unknown as DbClient));
}
