# app.vlayer.app is closed

The app offered accounts, scan history and a $49 plan for this scanner. Its database (the Supabase project `vlayer-dashboard`) has been paused since October 2026, so nobody could sign up or sign in. The scanner stays, free, as a command.

## What happens now

`dashboard/next.config.ts` sends every address of app.vlayer.app to vlayer.app/scanner, and `/legal/privacy` to vlayer.app/privacy. That includes the API, so nothing in `dashboard/` runs:

- The GitHub App gets no answer to its webhooks. If it is still installed somewhere, it does nothing there. Suspend it or delete it in GitHub, under Settings, Developer settings, GitHub Apps.
- The workflow it installed in other repositories still scans. Its last step, which uploaded the result here, has no effect.

What the accounts held, and what to do if someone asks for it, is in `vlayer-website`, in `docs/runbooks/2026-12-30-scanner-accounts-closed.md`.

## Check

```bash
for p in / /signup /pricing /projects /api/projects; do
  curl -s -o /dev/null -w "$p %{http_code} %{redirect_url}\n" "https://app.vlayer.app$p"
done
```

Every line should say 307 and `https://vlayer.app/scanner`.

## To reopen it

1. Resume the database in Supabase. It can be resumed until November 28, 2027.
2. Before anything else, make `dashboard/app/api/projects/[id]/scan/route.ts` check who is calling. It scans a project for anyone who knows its number.
3. Remove the two redirects from `dashboard/next.config.ts` and publish.

To undo it in a hurry, promote the previous deployment of the `dashboard` project in Vercel.
