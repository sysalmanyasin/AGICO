# Status-tile redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Apply design C to every screen.
**Architecture:** Static files, no build step. Logic in `claims.js`, screens in `app.js`, styles in `app.css`.
**Tech Stack:** HTML, CSS, JS modules, node --test.
**Spec:** docs/superpowers/specs/2027-01-01-redesign-c-design.md

## Global Constraints
- No database, sign-in, filter, Excel or PDF changes.
- Colours #F5F6F8, #FFFFFF, #1E2A4A, #5D6780, #E1E4EB. Fonts Newsreader and Instrument Sans.

## Review Focus
- Total money 0: bars are empty, never NaN.
- A tiny non-zero share still shows a sliver.
- An unknown portal status gets its own tile.
- Long amounts fit two tiles across at 320px wide.
- Clicking the total clears only the status filter.

### Task 1: `share(amount, total) -> number` in `claims.js`
- [ ] Test: share(0,0)=0, share(50,200)=25, share(1,1000000)=2 (minimum sliver), share(0,100)=0
- [ ] Fail, implement, pass, commit

### Task 2: Screens (`app.js`, `app.css`, `index.html`, `connect.html`)
- [ ] Tiles with share bars, total button, new look; commit

### Task 3: Browser check
- [ ] Admin and branch, 320/390/1280 wide, light and dark, no sideways scroll, no errors
