# Τρίτη Ματιά · Third Look

A mobile web app that reads a photo with the P·L·T method (Polycontexturality · Liminality · Transjunction), created by Alexander Tsigkas (Triact, triact.gr).

Take or choose a photo of a building or space, a workplace or process, a value stream map, an artwork, or anything else. The app returns, in plain words:

1. **Which logics meet** in the scene, what each one wants, and what in the photo shows it.
2. **Where they meet**: the thresholds, marked as numbered points on the photo.
3. **What would bring them into contact**: small, testable moves, each with a way to check that it works.
4. **The easy fix that hides the problem**, the open questions, and what one photo cannot show.

**Value stream maps (VSM):** in this mode the app also reads the map's data boxes and inventory triangles into an editable table (C/T, C/O, uptime, operators, stock) and calculates production lead time, value-added time and share, takt time and the bottleneck. The figures are computed by the page from the table, not by the model, and recalculate when you correct a value.

**Future state:** under the table, the app asks Claude for a future-state proposal (optionally with what cannot change and the goal): takt, continuous flow, FIFO lanes and supermarkets, one pacemaker with levelling, kaizen bursts and an implementation plan by loop. The page draws the future-state map with the usual VSM symbols and computes the figures itself (lead time, value-added time and share, stock, stock points), next to today's. Link types, sizes and times can be edited and everything recalculates. The proposal is marked as an example for discussion, not a solution. The shared code is `vsm/future.js` (run `node vsm/embed.mjs` after changing it); the server offers it at `POST /api/vsm/future`.

A switch shows the P·L·T terms (K, L, T, false third) for readers who know the method. In that view the app also connects the analysis to the **CCR library**: it finds up to three structurally related records, and drafts a new CCR record (Phase P0, K/L/T tables, false third, OD, the three refusals, verdict, remainder, trilingual signature) without a number, for review before registration.

The registry lives in `ccr/`: edit `build_registry.py`, run it, then `node ccr/embed.mjs` to update the page. Private entries go in `ccr/private.json`, which is never committed. The interface is in Greek and English.

## Files instead of photos

Besides photos, the app reads files: plain text (.txt, .md), Word (.docx), Excel (.xlsx), CSV and PDF. The file is opened on the device; only its text goes to Claude, never the file itself. Each meeting point in the reading then quotes the passage where it shows, instead of a point on a photo. Up to 60,000 characters, 40 PDF pages and 8 Excel sheets (400 rows each) are read; a note says when only the first part was used. A scanned PDF without a text layer is sent as images of its first three pages. Old .doc and .xls files must first be saved as .docx or .xlsx.

The file readers are in `vendor/` and load only when a file is chosen: Mozilla's PDF.js 6.5 (legacy build, Apache 2.0) and fflate 0.8 (MIT) for Word and Excel. Their licences are in the same folder.

## Who sets the rules for whom

At each meeting point the reading says which logic sets the rules there and which one is treated as material, how that shows, and what would change if they exchanged places (Günther's proemial relation, read in P·L·T as the mutual exchange of rule and object between two logics; the term appears only in the P·L·T-terms view). Each move is marked when it exchanges who sets the rules rather than keeping it, and the future-state value stream says how the information flow exchanges those places.

## Pasted text

Text can also be pasted straight into the page (an email, meeting notes, a process description, data copied from a table). It is read exactly like a .txt file: up to 60,000 characters, with quotes for each meeting point.

## Videos

A short video of a process or a movement can be chosen too. The page takes 2 to 8 frames at even intervals (one per second for videos under 8 seconds) on the device, and sends only those frames, never the video or its sound. Claude reads them as a sequence: what changes from frame to frame (waiting, walking, searching, handovers, queues) is the evidence a single photo cannot give. Each meeting point names the frame and is marked on a contact sheet of the frames with their times. The browser must be able to decode the video: MP4 (H.264) and WebM work everywhere; iPhone HEVC videos open in Safari.

## How it works

The whole app is one file, `index.html`. It runs as a Claude artifact and asks Claude to read the photo through the artifact's `sample` capability (with images enabled). The viewer must be signed in to Claude; the first analysis asks for their permission.

Before sending, the photo is scaled down to at most 1568 px on its longer side and re-encoded as JPEG. This also removes location and camera data. The last six analyses are kept only in the viewer's browser.

## Running it elsewhere

Outside claude.ai there is no `sample` capability, so the page shows the built-in example and explains that analysis needs a Claude sign-in. To offer analysis without a Claude account, the page needs a small server that calls the Claude API with your own key; the prompt and the expected JSON shape are in the `prompt()` function of `index.html`.

## Subscription version

The `server/` folder holds a server that offers the app by subscription: email sign-in, monthly analysis limits per plan, card payments through Stripe and analysis through Triact's own Claude API key. It runs in a complete test mode without any keys. See [server/README.md](server/README.md).

## Published version

https://claude.ai/artifact/2N65xoDK5yHVCnrrpkjKfN
