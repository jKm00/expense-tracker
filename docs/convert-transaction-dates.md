# Runbook: convert old purchase dates

One-time job for the release that fixes [#124](https://github.com/jKm00/expense-tracker/issues/124). Run it once on production, right after deploying.

## Why

Purchase dates used to be saved in UTC. Midnight on 11 November in Oslo was stored as `2026-11-10 23:00`, so the purchase showed up on the 10th. The app now saves the date and time the user saw (`2026-11-11 00:00`) and never converts it.

Deploying doesn't change purchases that are already saved. Until the script has run, old purchases show one hour early (two in summer), and those dated midnight show on the day before.

The script converts every old date from UTC to `Europe/Oslo`, since all of them were made there. Purchases created by the recurring job are skipped, because they were always saved at 12:00 on the right day.

## Production

You need the host, port, user, password and name of the production database, and this branch (or `main` after merging) checked out with `pnpm install` done.

### 1. Back up the database

There is no undo command. Use Railway's backup, or `pg_dump`:

```bash
docker run --rm -it -v "$PWD:/backup" postgres:18 pg_dump -h <host> -p <port> -U <user> -d <database> -Fc -f /backup/before-date-conversion.dump
```

`pg_dump` must be at least as new as the server, which is why this runs it from the `postgres:18` image. The file holds all your data, so don't commit it.

### 2. Merge and deploy

Railway applies the migrations before it starts the new version (`preDeployCommand` in `railway.toml`). Wait until the deploy has succeeded.

**From here until step 4 is done, don't add, edit or import anything.** New purchases are already saved in the new format, and the script would shift them.

### 3. Preview

```bash
pnpm -C apps/web db:convert-dates --host <host> --port <port> --user <user> --database <database>
```

This changes nothing. It asks for the password, or reads it from `PGPASSWORD`. Check that:

- it connected to the right host and database
- the number of purchases looks right
- the examples move forward by one hour, or two in summer

### 4. Convert

Same command with `--apply`. Type the database name when it asks.

```bash
pnpm -C apps/web db:convert-dates --host <host> --port <port> --user <user> --database <database> --apply
```

Everything happens in one database transaction, so it either converts all of them or none.

### 5. Check

- Run step 4 again. It should say `Already converted, nothing changed`.
- Open the app and check a purchase you know the date of, in the transaction list and in the Explore graph.

You can use the app as normal again.

## If something goes wrong

| Message | Meaning | What to do |
| --- | --- | --- |
| `Already converted, nothing changed` | It has run on this database before. | Nothing. |
| `Stopped, nothing changed: N purchases already have a local date and time` | Purchases were added or imported by the new version before the script ran. | Delete those purchases, run the script, then add them again. |
| `canceling statement due to lock timeout` | The app was using the table. Nothing changed. | Run it again. |
| A connection or SSL error | Wrong details, or the server doesn't use SSL. | Check the details. Remote connections use `--sslmode require`; the other options are `disable` and `verify-full`. |

If the dates are wrong after converting, restore the backup from step 1.

The script recognises purchases that are already converted by comparing their date with when they were added. It can miss one where you picked the date yourself, so keep to the rule in step 2.

## Importing export files

The import converts dates from old export files by itself. Never import a file into a database that hasn't been converted yet, or those dates are converted twice. A database that was emptied and filled by an import doesn't need the script.

## Testing on a dev database

If the dev data came from an import, its dates are already right. Put them back in the old format first, then let the script convert them. The fingerprint should be the same before and after.

1. Take a fingerprint of the dates:

   ```bash
   psql -h localhost -U postgres -d expense_tracker -At -c "select md5(string_agg(id::text || date::text, ',' order by id)) from transactions"
   ```

2. Put the dates back in UTC and remove the note that says they are converted. Run this once, and **never on production**:

   ```bash
   psql -h localhost -U postgres -d expense_tracker -1 -c "update transactions set date = date at time zone 'Europe/Oslo' at time zone 'UTC' where not (source = 'recurring' and date::time = '12:00')" -c "comment on column transactions.date is null"
   ```

3. Run steps 3 and 4 above with `--host localhost --user postgres --database expense_tracker`.
4. Take the fingerprint again and compare.

## After it has run

Move this file to `docs/archive/`. The script (`apps/web/src/lib/db/convert-transaction-dates.ts`) and its `db:convert-dates` command can be deleted.
