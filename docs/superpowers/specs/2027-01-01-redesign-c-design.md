# AGICO redesign C: status tiles

## Why
Branches and admin want a graceful, simple screen. On phones the eight status rows push claims too far down.

## Goals
- Status tiles, two per row on phones, each with count and amount, including zero.
- Each tile carries a thin bar showing its share of the money. It replaces the single bar under the total.
- The total at the top also clears the status filter (replaces the "All claims" row). An odd last tile spans the row.
- One new look on every screen: sign-in, claims, claim details, reports, branches, Gmail connect.

## Non-goals
Database, sign-in, filter, Excel or PDF changes. New features.

## Approaches
A. Payment path: status list first; claims on a second step.
B. List first: statuses behind one control; most compact, hides amounts.
C. Status tiles (picked): every status visible, smallest change in behaviour.

## Look
- Colour: page #F5F6F8, surface #FFFFFF, ink #1E2A4A, quiet #5D6780, line #E1E4EB. Status colours keep their meanings. Dark mode kept.
- Type: Newsreader for the total and headings, Instrument Sans for everything else.
- White header with ink text instead of the dark green bar. Left aligned. No decorative motion.

## Constraints
Static files, no build step. No sideways scrolling. Keyboard focus visible. Data shown as text.
