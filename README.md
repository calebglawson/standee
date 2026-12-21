<p align="center"><img src="icons/icon128.png" width="96" alt=""></p>

<h1 align="center">Standee</h1>

<p align="center">A browser extension that picks a random standup order, with a fun shuffle and an optional per-person timer, as an overlay on whatever page you're on.</p>

<p align="center"><img src="docs/setup.png" width="300" alt="Standee setup screen: roster with checkboxes, minutes each, shuffle style, theme, sound option, and the Shuffle & start button"></p>

## Features

1. **Random order:** tick who's here, click **Shuffle & start**. The roster is remembered.
2. **Eleven shuffle animations:** slot machine, cards, wheel, dice, race, lottery balls, ball drop, claw machine, hat, terminal and rubber ducks, or Random for a different one each time. The animation stays on screen for the whole standup and moves on with each speaker.
3. **Optional timer:** a countdown per person with a progress bar. It warns in the last 10 seconds, turns red at zero, and counts the overtime. It never moves on by itself.
4. **Timings:** the end screen shows how long each person spoke. Every standup is saved, and **Export CSV** downloads them all (date, name, seconds, limit).
5. **Out of your way:** drag it anywhere, resize it from the corner, minimize it. Size and position are remembered.
6. **Light and dark:** follows your system theme, or pick Light or Dark in setup.
7. **Keyboard:** → or Space for the next person, ← to go back.
8. **Private:** no network requests, no accounts. Everything is stored in the browser's local extension storage.

![All eleven shuffle styles](docs/styles.png)

## Install

Standee isn't in the browser stores yet, so load it from this folder.

1. **Chrome, Edge, Brave:** download or clone this repo. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick the folder. Keep the folder where it is: Chrome ties your saved roster to its location.
2. **Firefox (126 or newer):** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and pick `manifest.json`. Firefox removes temporary add-ons when it restarts.

## Use

1. Click the Standee toolbar icon on any page. Click it again to hide or show the overlay.
2. Add names, and untick anyone who's out today.
3. Optional: set **Minutes each** for a timer, and **Sound** for a tick in the last 10 seconds and a ding at zero.
4. Pick a **Shuffle style**, then click **Shuffle & start**. Click the animation to skip it.
5. Step through with **Next** and **Prev**. **Skip** leaves someone out of this standup only; the saved roster stays the same.
6. After the last person, the end screen lists each person's time. **Done** goes back to setup. **Export CSV** (also under the setup button) downloads every saved standup. Ending a standup early with **End standup** still saves the times so far.

The current standup isn't saved, so reloading the page ends it. Browsers don't let extensions run on their own pages (`chrome://`, `about:`, the extension stores), so the overlay can't open there. When your system asks for reduced motion, the animations jump straight to their end and the picked name fades in.

## Shuffle styles

| Style | What happens |
| --- | --- |
| Slot machine | A reel spins and stops on the first speaker. Each Next rolls it one row. |
| Cards | A deck shuffles, then deals into the speaking order. |
| Wheel | A wheel of names spins; the name under the pointer ticks along below it. |
| Dice | A die tumbles through names and lands on one. |
| Race | Everyone races; the finishing order is the speaking order. |
| Lottery balls | Balls tumble in a drum and one rolls out per speaker. |
| Ball drop | A ball bounces down through pegs into a name's slot. |
| Claw machine | A claw grabs a name from the pile (it fumbles the first try). |
| Hat | Slips come out of a top hat and unfold. |
| Terminal | A fake shell prints the order, decoding each name. |
| Rubber ducks | Ducks float around a water channel; one is picked up and turned over to read the name on its bottom. |

## Development

No build step and no dependencies. The extension is plain JavaScript:

| File | Job |
| --- | --- |
| `manifest.json` | Manifest V3, for Chrome and Firefox. Uses `activeTab`, so it needs no access to sites until you click it. |
| `background.js` | Injects the overlay into the current tab on toolbar click. |
| `overlay.js` | The panel: roster, timer, controls, drag and resize, in a closed shadow root. |
| `anims.js` | The shuffle styles. |
| `logic.js` | Pure helpers (shuffle, time format, wheel math, stepping through the order, CSV export), shared with the tests. |

Run the tests with Node 18 or newer:

```sh
node --test test/
```

After editing, click the reload button on the extension in `chrome://extensions` (or **Reload** in `about:debugging`).

To regenerate the toolbar icons from `icons/logo.svg`:

```sh
for n in 16 32 48 128; do
  printf '<body style="margin:0"><img src="file://%s/icons/logo.svg" width="%s" height="%s" style="display:block">' "$PWD" $n $n > /tmp/icon.html
  chromium --headless=new --hide-scrollbars --default-background-color=00000000 --window-size=$n,$n --screenshot="$PWD/icons/icon$n.png" file:///tmp/icon.html
done
```

## License

[MIT](LICENSE)
