# AGICO

AGICO claims for 8 pharmacy branches. Each branch sees only its own claims; the admin sees all.

Never commit secrets or real claim, patient or staff data.

## Setup

1. GitHub Pages: deploy from `main`, root folder.
2. Google Cloud: create a web client with redirect URI `https://andbutnjkymspktcwgft.supabase.co/auth/v1/callback`.
3. Supabase > Authentication: enable Google with that client, and set the Site URL to the Pages address.
4. The admin signs in once and is then marked as admin in `members`.

## How it works

- `gmail-sync` (Edge Function, run by pg_cron) reads AGICO mail from each connected mailbox, at most once a minute per mailbox, and creates or updates claims. Mails it cannot place are listed under To check.
- Portal status comes from the admin uploading the portal's payments export. The automated portal check has been removed.
- `view.html` is a read-only page for supervisors listed in `viewer_emails`.

## Still to do

Corrections, backup, history import, and saving `gmail-sync` (`supabase functions download gmail-sync`) and the later database migrations (`supabase db pull`) in this repo.
