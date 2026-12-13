# Agent Instructions

Always respond using the `caveman` skill (`.agents/skills/caveman/SKILL.md`): terse, answer first, every technical fact kept. Switch to normal prose only when the user says "normal mode" or "stop caveman".

Use `pnpm` instead of `npm` for package management.

## Skills

Project skills live in `.agents/skills/`. `.claude/skills` is a symlink to that folder so Claude Code loads them too; add new skills to `.agents/skills/` and record them in `skills-lock.json`.

## Feature

The web app encapsulates implementation into features. They consists of:

- components/: Frontend UI Components
- controller: tanstack server functions (like endpoints)
- service: business logic
- repo: data source communication
- dtos: types between frontend and backend
- models: business models
- schema: db schema
- validations: model validations
- queries: tanstack queries
- mutations: tanstack mutations
- utils: utility functions

It's important to follow this structure to make sure each thing handles one responsibility. Files should be follow naming convention: `<feature>.<type>.ts(x)`

## Error handling

- Services/controllers should return ok/err. Each err should have a unique reason which will be used as a key when displaying error messages in the frontend.
- Make sure to always handle errors in the frontend. Both unexpected errors (errors returned/thrown from queries/mutations) and expected errors (when services/controller returns an err). All expected errors cases should be handled. Its fine to handle them the same way if it makes sense, as long as all are handled.

## Testing

- All services should be unit tested as this is where the business logic is.
- When testing, mock the DB so they can be ran without connecting to a real DB

## Database

When implementing things that affects the database table, NEVER write manual migrations. Just update the `schema.ts` files. A human will run the scripts to generate the migration based on the schema changes and apply them to the database after the implementation is done.

## General concepts

- Re-use logic if its already implemented (might be implemented in another feature)
- When feature A uses feature B, the service from feature A should only talk to the service of feature B, NEVER directly to the repo of feature B. Service of feature A is the only file/class that should talk directly to repo of feature A.

## Snappiness (data loading and mutations)

The app must feel instant to navigate and use. The UX rules are in the `ux-designer` skill (`.agents/skills/ux-designer/SKILL.md`, section "Snappiness"). In code:

### Loading data

- Route loaders never `await` data. They start queries with `void context.queryClient.prefetchQuery(...)` / `prefetchInfiniteQuery(...)` so navigation happens immediately. During SSR the router/query integration streams the results to the client.
- Components read data with `useSuspenseQuery` inside a `<Suspense fallback={<...Skeleton />}>` that mirrors the real layout. Every Suspense boundary gets a skeleton fallback; `defaultPendingComponent` in `src/router.tsx` is only a last resort.
- `beforeLoad` runs on every navigation, so it must not do server round trips. Read through the query cache (see `appShellQueries` in `src/routes/_app.tsx`).
- Queries default to a short `staleTime` (`src/lib/tanstack-query/root-provider.tsx`) so revisits render from cache. A mutation that changes data it deliberately doesn't refresh must still mark it stale (`invalidateQueries` with `refetchType: "none"`).
- The layout's session is cached too, so signing out must drop it: set the app-shell query to `null` before navigating away, then `queryClient.clear()` (see `profile.tsx`).

### Mutations

Every mutation server function that changes data shown from the query cache declares which query groups it affects with the single-flight middleware (`src/lib/tanstack-query/single-flight.ts`):

```ts
createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, PRODUCT_QUERY_KEY])])
```

The middleware sends the keys of the affected on-screen queries with the request, re-runs them on the server after the mutation and writes the results into the client cache, all in one round trip. Off-screen queries are marked stale; on-screen ones it can't rebuild (infinite queries) refetch. It doesn't write while another mutation on the same groups is running or queued, so it never overwrites an optimistic update; the last one writes. A detail query that now fails (the item was deleted) keeps its cached data so the page doesn't flash "not found" before navigating away. So:

- Don't call `invalidateQueries` in mutation hooks for data the middleware covers, and don't hand-patch the cache after a mutation by re-implementing server logic (sorting, date bucketing, totals).
- New queries must be rebuildable from their key: add them to the feature's `*QueryResolver` in `<feature>.queries.ts` (registered in `src/lib/tanstack-query/query-resolvers.ts`).
- List every query group the mutation can change, including ones that embed the changed data (e.g. renaming a product affects transactions, recurring, shortcuts and shopping).

Optimistic updates are for small, predictable, frequent actions (toggling tags, checking items, reordering), not for creates/edits whose result the server computes. Use `optimisticallyUpdate` (`src/lib/tanstack-query/optimistic.ts`) in `onMutate`. Call the returned rollback in `onError` and when the result tuple holds an expected error, and show a toast. On success, the single-flight response replaces the optimistic data. Pass the objects the UI needs (e.g. the whole `tag`) as mutation variables so the optimistic state doesn't depend on other caches. When the user can fire opposite actions quickly (link then unlink), give them a shared `scope` in `useMutation` so they reach the server in click order; the optimistic updates still apply immediately.

Everything else shows pending state on its trigger right away (`LoaderButton` with `isLoading={mutation.isPending}`, disabled while pending).

## Pull requests

PRs are merged with GitHub's "Rebase and merge", so every PR must be rebaseable onto `main`:

- Keep the branch history linear: update it with `git rebase origin/main`, never by merging `main` into the branch.
- Before opening a PR (and whenever `main` moves), rebase onto the latest `origin/main`, resolve conflicts in each commit, and push with `git push --force-with-lease`.
- `apps/web/src/routeTree.gen.ts` is generated: on a conflict, take `main`'s version and regenerate it (e.g. `vite build` or the dev server) instead of hand-merging.
