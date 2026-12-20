# Standee

Standup helper as a browser overlay: tick who's here, shuffle, go. Optional per-person countdown that turns red in overtime and never auto-advances.

## Install (unpacked)

1. **Chrome / Edge / Brave:** open `chrome://extensions`, turn on Developer mode, then click **Load unpacked** and pick this folder.
2. **Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `manifest.json`. The add-on is removed when Firefox restarts.

## Use

1. Click the Standee toolbar icon on any page. Click it again to hide or show the overlay.
2. Add names and untick anyone who's out. Leave **Minutes each** blank for no timer. With a timer, a bar empties as time runs down. In the last 10s the timer turns yellow and pulses, at 0 it turns red and the panel flashes, and then it counts up the overtime. The optional **Sound** setting adds a tick each second for the last 10s and a ding at 0.
3. Pick a **Shuffle style**: Slot machine, Cards, Wheel, Dice, Random (the default, a different style each time) or None. Click the animation to skip it. The timer starts when the first speaker lands, and confetti plays on the Done screen. Animations are off if your OS asks for reduced motion.
4. Click **Shuffle & start**. **Next**, **Prev** and **Skip** (leaves the person out of this standup, like unticking them; the saved roster is unchanged) step through the order. With the overlay focused, → / Space go to the next person and ← goes back.
5. Drag the header to move the overlay and the corner grip to resize it; with the grip focused, the arrow keys resize it too. Use – to minimize it and × to close it. Size and position are remembered between uses.

The roster and timer setting are saved locally. The current standup is not saved, so reloading the page ends it.
Browsers block extensions on `chrome://` pages and the extension stores, so the overlay can't open there.

## Icons

`icons/logo.svg` is the source. To regenerate the PNGs, from this folder:

```sh
for n in 16 32 48 128; do
  printf '<body style="margin:0"><img src="file://%s/icons/logo.svg" width="%s" height="%s" style="display:block">' "$PWD" $n $n > /tmp/icon.html
  chromium --headless=new --hide-scrollbars --default-background-color=00000000 --window-size=$n,$n --screenshot="$PWD/icons/icon$n.png" file:///tmp/icon.html
done
```

## Test

`node --test test/`
