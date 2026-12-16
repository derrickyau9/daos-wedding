# Coding agent workflow

Goal: turn an illustrated demo into a personal bilingual wedding invitation. Respond in the couple’s language. Keep preview and production separate.

## 1 · Run the sample

- Work in an isolated directory. If the repository is already present, inspect changes first and keep the user's work intact.
- Use Node.js 24. Run `npm ci`, then `npm run preview`. The default address is http://127.0.0.1:4173. Use another PORT if occupied.
- Look at the cover, the garden and the RSVP before styling. A returning couple may already have `private/invitation.json`. Preserve it. Do not copy personal assets from any other site.

## 2 · Ask once

Gather only the missing essentials in a single short message. Confirm how to display both names, the local date, time if known, venue and address, which pictures may appear publicly, language preferences, a short invitation and any visual reference. Use examples only for clearly marked previews. Keep unknown time blank. Never invent personal history or quotes.

## 3 · Art-direct the invitation

1. Run `npm run init`. Edit the ignored `private/invitation.json`. Put authorized originals in `private/photos/`. Reference individual files as `photos/name.jpg`. Keep `invitation.example.json`, `demo/` and tracked screenshots fictional.
2. Pick a cover with a strong focal point. Use an establishing shot, a portrait and a detail to vary scale if the couple supplies them. Alternate visual density. Remove near duplicates. Keep faces and hands clear of crops. Treat source files as read-only.
3. Set `focus` per frame and write accurate bilingual alt text. Review the mobile and desktop compositions independently. Try wine, ink or marine for contrast. Page layout lives in `src/page.css`, scoped form styles in `src/reply/reply.css`.
4. Keep a direct RSVP link, native form controls, clear errors and a static fallback. Preserve language changes without losing typed replies. Keep the GitHub link, clipboard fallback and DaOS credit usable.
5. For a custom garden see `src/garden/`. Deferred loading, reduced motion, ability to continue and release of graphics resources matter. If the scene changes, regenerate corresponding stills without personal details before sharing a template.

## 4 · Prove it works

- Run `npm run check` after each batch of changes. It builds the app. Refresh the preview or run `npm start` if the server is stopped.
- Run `npx playwright install chromium` once, then `npm run test:ui`. It launches a loopback server with a temporary database, verifies four widths and stores private preview screenshots in `private/qa/`. Set BROWSER_CHANNEL to msedge or chrome to use a locally installed browser.
- Inspect the 320 px, 390 px and desktop previews. Review the language switch, viewer, name wrapping, letter spacing, gallery rhythm and manual copy. Check the garden separately with live graphics and with `?garden=still`. Verify RSVP retries using sample data only.
- Show the couple the actual screenshots and local URL. Identify any demo content that still needs replacement and any unsupported hardware you could not test.

## 5 · Release deliberately

Keep `private/`, `src/generated/`, `data/`, `dist/`, local configuration, uploads, databases, logs and guest information out of Git. Check staged paths and inspect image contents. Do not upload personal previews to public issues, commits or CI artifacts. For a release, confirm the target and authorized media first. Use a persistent production SQLite path outside the web root, back up the current deployment and verify rollback. Never test against a real guest list. Report the resulting URL and checks.
