# Wildward

Defend an enchanted forest against an autonomous runner. Start at A1 and keep the runner from reaching the Elder Shrine in C3. The forest wins after three falls anywhere in the world or a single trap. A fall restarts the current room. Reaching a passage simply moves the runner into the adjacent room.

## Play

Run `npm install` and `npm run dev`, then open [Wildward](http://127.0.0.1:5173/). Press **Enter** or Xbox **Menu** to start. Press a button on a connected controller to enable gamepad prompts in a browser with standard Gamepad API support.

| Xbox | Keyboard | Terrain |
| --- | --- | --- |
| X | C | Slide the left block four tiles left |
| Y | V | Pull the two bridge halves three tiles apart on each side |
| A | Z | Slide the low block four tiles right |
| B | X | Retract the right column by five tiles |
| LB | Space | Slow the runner to 40% of their current speed |

Tap a terrain control again to reverse a movement. The four controls can operate simultaneously. The on-screen buttons also respond to clicks and taps. Dotted outlines show the other position. Solid terrain, including the little remaining column and both bridge halves, can catch the runner.

**Slow** lasts up to two seconds and recharges in 14 seconds from activation. Use it during a jump or to counter a burst. The terrain, trap countdown and cooldowns keep their usual pace. You can also click the hourglass next to the terrain buttons. Active effects end on exiting a room or losing a life. Cooldowns carry over. Pausing freezes all timers.

The two live maps in the top right show the room and the full world. The area map follows the runner and moving blocks. The world map highlights your current room, the passages taken and the single gold shrine. Look for glowing gaps in the trees and stone walls. The thorny floor costs the runner a life outside the open shafts.

- **G / View** opens the paused world map. Follow passages with arrows or the D-pad. Click any room to inspect it. The white dot with an orange rim tracks the runner and the dotted frame shows the camera. Each room uses 32 × 26 square tiles. The camera covers 40 × 22.5 tiles at 16:9, including the surrounding walls.
- **R / Xbox X** on the map repeats the inspected room in practice. Press **Enter** during practice or choose **Start game** with **Xbox Y** in the pause menu for a full run from A1.
- **Esc / Menu** pauses. **H** displays instructions and **M** toggles audio.

## What to try

Leave the first bridge intact to see the eastern route through B1 and C1. A1 has two openings on its east wall. Lower the column with Xbox **B** or keyboard **X** before the runner lands on it to reach the lower tunnel into B1. Leave it raised to take the upper tunnel. Split the bridge before the jump from the left slide to divert the runner south through A2, A3, B3 and B2. Both approaches join at C2. A clean run takes about 44 seconds by the upper route and 66 seconds through the caverns.

The runner occupies one square tile in every pose. The leaf marks the targeted platform. Watch the three runner powers in the lower left.

- **Double jump** can rescue an early miss. The runner kicks upward and accelerates toward a landing. It recharges in 9 seconds.
- **Burst** gives the runner 40% extra speed for up to 1.65 seconds when launching from a controllable block. It recharges in 13 seconds.
- **Whip** can catch a ledge after a later miss. Move the anchor during the swing to disrupt the recovery. It recharges in 12 seconds.

Landing on a matching rune reduces one runner cooldown by up to four seconds, once per rune per attempt.

Force three landings on the same block in a room to trap the runner. In A3 and C3 you can also pull the left slide away and retract the column while the runner is in the well. Keep both exits closed for 2.4 seconds.

## Verification

Run `npm test` for simulation and input tests and `npm run build` for type checking and the production bundle. Install Playwright Chromium with `npx playwright install chromium`, then run `npm run test:browser`. Set `CHROMIUM_PATH` to an existing browser executable if needed. The gamepad tests simulate standard inputs. Physical hardware and browser-specific mappings require a manual check.

## Assets

The [art notes](ART.md) include the original image prompts. Forest ambience and foliage movement come from the Sound plugin. The game uses Web Audio for interactive jump, landing, movement and scoring cues. The fonts are Cinzel and Nunito Sans from Fontsource.

## GitHub Pages

In [the repository’s Pages settings](https://github.com/tynes/wildward/settings/pages), choose **GitHub Actions** as the source. Push to `main` or run [Deploy Wildward to GitHub Pages](https://github.com/tynes/wildward/actions/workflows/pages.yml) manually. The workflow tests the game, builds it with Node 24, and publishes only `dist/`.

The default game URL is [tynes.github.io/wildward/](https://tynes.github.io/wildward/). The build uses relative asset URLs so the same files work under a repository path or at a domain root.
