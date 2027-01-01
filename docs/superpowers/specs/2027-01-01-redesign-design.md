# AGICO Claims screen redesign

## Why
Any branch should see where its money is on a calm, simple screen, with the status filters DUA has.

## Goals
- Claims, Reports and (admin only) Branches views.
- Every status always shown with count and amount, including zero.
- Filters: branch (admin), month, status, search; More filters: date range, amount range.
- Phone layout with no sideways scrolling. Light and dark.
- Gmail connect works from agico.duapharma.com.

## Non-goals
New data, new sign-in, database changes, the portal check, DUA's Review and E-mail screens.

## Approaches
1. Restyle only: safest, stays crowded, empty statuses stay hidden.
2. Rebuild the screen on the same data and sign-in, still static files (picked).
3. Framework rebuild: more setup than this app needs.

## Design
White and grey-green, deep teal text, colour only for status. Fraunces headings, Figtree body.
Headline is the money not yet paid, over one bar split by status. Excel and PDF downloads follow the filters.
