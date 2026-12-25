# Element Duel

A one-on-one elemental wizard duel in third person. Pick your element, then fight the AI or a friend online. It runs in the browser with no install and no build step.

## Play online with a friend

1. One player opens **Online** and presses **Create Room**.
2. Send the invite link or the five-character code to the other player.
3. When both are in, each picks a mage and presses **Fight**.

The two browsers connect directly to each other (WebRTC). Public Nostr relays are only used to find each other. Some school and office networks block this kind of connection; mobile data usually works.

## Controls

Move `WASD`, jump `Space`, aim with the mouse, magic `Click` `Q` `E` `F` `Shift` `X`, ultimate `R`, music `M`, options `Esc`. Phones use on-screen buttons.

## Run locally

Serve the folder with any static web server, for example `python3 -m http.server`, and open the page.

## Files

- `index.html` screens and styles, `game.js` rules, AI, online play and menus
- `gfx.js` `water.js` `body.js` `people.js` `icons.js` `sound.js` graphics, animation and sound
- `volt.js` and the other element files: one mage per file
- `web.js` room codes and the direct connection

Credits and licenses for everything used are in [CREDITS.md](CREDITS.md).
