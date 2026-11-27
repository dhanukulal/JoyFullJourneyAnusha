# Anusha & Rakshith’s wedding invitation

Open `index.html` in a modern browser. The English site works from this folder without a build step. Online maps and calendar providers require an internet connection.

The website takes its details from the original Kannada card. The wedding is on Sunday, 10 January 2027 in Mangaluru. The bride’s procession leaves at 8:30 AM and the wedding ceremony is at 12:10 PM, both in Indian Standard Time.

## Guest features

- Photographic carved teak doors revealing a peach Kerala backwater invitation scene
- Reversible Open Doors / Close Doors animation and Replay Entrance from the welcome page
- Keyboard-accessible entrance, Skip intro at every stage, and reduced-motion fades
- An illustrated envelope remains available through View invitation
- Illustrated welcome and optional wedding music
- Schedule, countdown, map and directions, and calendar download
- Filterable gallery with a full-size viewer and a separate download of the original Kannada card
- Shareable RSVP replies, a guestbook, and a downloadable keepsake

RSVP replies and guestbook wishes are stored in the visitor’s browser. Guests can share them with the family through their preferred messaging app.

## Edit the invitation

- Edit the invitation text and venue links in `index.html`. The countdown and calendar use the `datetime` value on `wedding-start`.
- Replace `assets/kannada-invitation-card.jpg` when the printed card changes.
- To use your own soundtrack, place an MP3 in `assets/` and add its `src` to the `wedding-audio-track` element in `index.html`.

## Customize the entrance

- **Names and date:** the entrance reads the names from `#couple-names` and the date from `#invitation-date time` in `index.html`. Keep these in sync with the main wedding details. The ceremony countdown and calendars still read `#wedding-start`.
- **Wording and timing:** edit `entranceConfig` in `entrance-cinematic.js`. Doors open and close in 2,500 ms, entry into the welcome page takes 1,100 ms, and reduced-motion fades take 180 ms.
- **Colors and layout:** edit `entrance-cinematic.css`. The previous `entrance.js` and `entrance.css` are retained as historical source; the page now loads the cinematic files.
- **Artwork:** `assets/entrance/` contains separate optimized WebP layers for the scenery, left door, right door, carved arch, jasmine/foliage, wooden floor, and brass lamps/flowers. Their combined size is about 1.05 MiB. Each door rotates independently; the arch and decorations stay fixed. Invitation text remains editable HTML. The thin gold ornament is SVG, while all venue artwork is raster. See `assets/entrance/PROMPTS.txt` for the generation prompts.
- **Typography:** Great Vibes supplies the calligraphy, with the existing Cormorant Garamond for supporting text. Both are local assets with bundled licenses.

The entrance follows `closed → opening → opened → closing → closed`, or `opened → invitationOpening → welcomePage`. Replay creates a fresh entrance after the previous overlay has been removed. The native modal contains focus and blocks background interaction; Skip or Escape immediately restores scrolling and focuses the welcome heading. Artwork decodes before Open Doors is enabled, with a six-second timeout. If the photographic doors fail to load, guests see a message and a usable invitation action instead of synthetic substitute doors. With JavaScript disabled, guests can use the wedding page directly.

## Browser checks

Run `node tests/entrance.browser.cjs` with Node.js 22+ and local Chrome installed. On other platforms, set `CHROME_PATH` to the browser executable. This dependency-free check starts a temporary local server and headless browser, then closes both. Screenshots are written to the temporary directory printed by the script.

The checks cover desktop, 390 px and 320 px phones, tablet and landscape layouts, repeated taps, multiple open/close cycles, a stationary arch, replay, Skip during each state (including closing), keyboard controls, focus containment, reduced motion, failed artwork, JavaScript-disabled access, existing View invitation, and scrolling after completion.
