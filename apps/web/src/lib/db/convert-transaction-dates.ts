/**
 * One-time conversion of transactions.date from UTC to local date and time.
 *
 * Purchases used to be saved as moments in UTC, so midnight on 11 November in
 * Oslo was stored as 10 November 23:00. The app now stores the date and time
 * the user saw. This rewrites the old rows, all of which were made in Oslo.
 *
 * It only looks unless you pass --apply, and it refuses to run twice: the
 * conversion leaves a comment on the column, in the same database transaction.
 *
 *   pnpm db:convert-dates --host localhost --user postgres --database expense_tracker
 *
 * Asks for the password, or reads it from PGPASSWORD. It never reads .env, so
 * it can't end up on another database than the one you typed.
 */
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { Client, type ClientBase } from "pg";

const TIMEZONE = "Europe/Oslo";
const MARKER = "Local date and time.";

// The recurring job always saved noon UTC on the right day already.
const NEEDS_CONVERSION = `not (source = 'recurring' and date::time = '12:00:00')`;
const CONVERTED = `(date at time zone 'UTC' at time zone '${TIMEZONE}')`;

// A purchase logged on the spot is dated the moment it was added. When that
// matches the Oslo clock instead of UTC, it's already a local date: saved by
// the new version of the app, or imported by it from an export file.
const ALREADY_LOCAL = `source in ('manual', 'integration') and
  abs(extract(epoch from date - (created_at at time zone 'UTC' at time zone '${TIMEZONE}'))) < 120`;

const USAGE = `Usage: pnpm db:convert-dates --host <host> --user <user> --database <name> [options]

  --port <port>      Default 5432
  --sslmode <mode>   disable, require (encrypted, certificate not checked) or
                     verify-full. Default: disable on localhost, else require
  --apply            Write the changes. Without it, only shows what would change

The password is asked for, or read from PGPASSWORD.`;

class Refusal extends Error {}

async function convertTransactionDates(
  client: ClientBase,
  { apply, confirm }: { apply: boolean; confirm?: () => Promise<boolean> },
) {
  await client.query("begin");
  try {
    // Nothing may be saved between looking and converting. Give up rather
    // than wait: a queued lock would block the running app.
    await client.query("set local lock_timeout = '5s'");
    await client.query(
      `lock table transactions in ${apply ? "access exclusive" : "access share"} mode`,
    );

    const { rows: columns } = await client.query(`
      select format_type(atttypid, null) as type, col_description(attrelid, attnum) as comment
      from pg_attribute
      where attrelid = 'transactions'::regclass and attname = 'date'`);
    const column = columns[0];
    if (column?.comment?.startsWith(MARKER)) {
      throw new Refusal(`Already converted, nothing changed. (${column.comment})`);
    }
    if (column?.type !== "timestamp without time zone") {
      throw new Refusal(`transactions.date has an unexpected type: ${column?.type}`);
    }

    const { rows: counts } = await client.query(`
      select count(*)::int as total,
        (count(*) filter (where ${NEEDS_CONVERSION}))::int as convert,
        (count(*) filter (where ${NEEDS_CONVERSION}
          and ${CONVERTED}::date <> date::date))::int as other_day,
        (count(*) filter (where ${NEEDS_CONVERSION}
          and date_trunc('month', ${CONVERTED}) <> date_trunc('month', date)))::int as other_month,
        (count(*) filter (where ${ALREADY_LOCAL}))::int as already_local,
        to_char(max(created_at), 'YYYY-MM-DD HH24:MI') as newest
      from transactions`);
    const summary = counts[0];
    console.log(`
Purchases:                    ${summary.total}
  to convert:                 ${summary.convert}
    of which get another day: ${summary.other_day}
    of which another month:   ${summary.other_month}
  already right (recurring):  ${summary.total - summary.convert}
Last one was added:           ${summary.newest ?? "-"} UTC`);

    if (summary.already_local > 0) {
      throw new Refusal(`
Stopped, nothing changed: ${summary.already_local} purchases already have a local date and time, so
converting would shift them twice. They were added or imported by the new
version of the app. Remove them, convert, and then add or import them again.`);
    }

    const { rows: examples } = await client.query(`
      select coalesce(store, '(no store)') as store,
        to_char(date, 'YYYY-MM-DD HH24:MI') as "from",
        to_char(${CONVERTED}, 'YYYY-MM-DD HH24:MI') as "to"
      from transactions where ${NEEDS_CONVERSION}
      order by (${CONVERTED}::date <> date::date) desc, date desc limit 8`);
    if (examples.length > 0) console.table(examples);

    if (!apply) {
      await client.query("rollback");
      return { converted: 0 };
    }
    if (confirm && !(await confirm())) throw new Refusal("Cancelled, nothing changed.");

    const { rowCount } = await client.query(
      `update transactions set date = ${CONVERTED} where ${NEEDS_CONVERSION}`,
    );
    if (rowCount !== summary.convert) {
      throw new Error(`Expected to convert ${summary.convert} purchases, got ${rowCount}`);
    }
    await client.query(
      `comment on column transactions.date is '${MARKER} Converted from UTC to ${TIMEZONE} on ${new Date().toISOString()}'`,
    );
    await client.query("commit");
    return { converted: rowCount };
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  }
}

function ask(question: string, { hidden = false } = {}) {
  return new Promise<string>((resolve) => {
    const readline = createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    readline.on("close", () => {
      if (!answered) resolve("");
    });
    readline.question(question, (answer) => {
      answered = true;
      readline.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer);
    });
    if (hidden) {
      // Keep the typed password off the screen
      (readline as unknown as { _writeToOutput: () => void })._writeToOutput = () => {};
    }
  });
}

function getSsl(mode: string) {
  if (mode === "disable") return false;
  if (mode === "require") return { rejectUnauthorized: false };
  if (mode === "verify-full") return true;
  throw new Refusal(`Unknown --sslmode: ${mode}\n\n${USAGE}`);
}

async function main() {
  const { values } = parseArgs({
    options: {
      host: { type: "string" },
      port: { type: "string", default: "5432" },
      user: { type: "string" },
      database: { type: "string" },
      sslmode: { type: "string" },
      apply: { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });
  const { host, port, user, database, apply } = values;
  if (values.help) return console.log(USAGE);
  if (!host || !user || !database) throw new Refusal(USAGE);

  const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);
  const sslmode = values.sslmode ?? (isLocal ? "disable" : "require");
  const ssl = getSsl(sslmode);
  const password =
    process.env.PGPASSWORD ?? (await ask(`Password for ${user}@${host}: `, { hidden: true }));

  const client = new Client({
    host,
    port: Number(port),
    user,
    database,
    password,
    ssl,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    console.log(`Connected to ${database} on ${host}:${port} (sslmode ${sslmode})`);
    const { converted } = await convertTransactionDates(client, {
      apply,
      confirm: async () =>
        (await ask(`\nType the database name (${database}) to convert: `)) === database,
    });
    console.log(
      apply
        ? `\nDone. Converted ${converted} purchases.`
        : "\nNothing was changed. Run again with --apply to convert.",
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Refusal ? error.message : error);
  process.exitCode = 1;
});
