# AGICO

AGICO claims for 8 pharmacy branches. Each branch sees only its own claims; the admin sees all.

Never commit secrets or real claim, patient or staff data.

## Setup

1. GitHub Pages: deploy from `main`, root folder.
2. Google Cloud: create a web client with redirect URI `https://andbutnjkymspktcwgft.supabase.co/auth/v1/callback`.
3. Supabase > Authentication: enable Google with that client, and set the Site URL to the Pages address.
4. The admin signs in once and is then marked as admin in `members`.

## Status

Done: branch tables and row-level security, sign-in, invite links, approval, claim list.

To do: Connect Gmail and sync, portal check, corrections, review and e-mail screens, exports, backup, history import.
