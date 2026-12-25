# MindGlitch

A free Stroop game with 60-second rounds and unlimited Zen sessions for phones, tablets and desktops. Match the ink, dodge distractions or remember four cards. The browser and Android versions use the same game code, with no sign-in, tracking service or server-side database.

## Play

Pick a difficulty and try the example. Each difficulty has two ways to play.

- **Start game** begins a 60-second round after a short countdown.
- **Zen mode** starts immediately and continues until you choose **Finish** during play or from the pause menu. Easy and Medium have no deadline. Difficult gives you 15 seconds per question and unlimited sets.

Use the on-screen buttons, a mouse or the number keys. **Pause** or **Escape** hides the board and stops the clock. Leaving the tab pauses active play. **Quit game** discards the unfinished session.

| Mode | Task | Controls |
| --- | --- | --- |
| Easy | If the word Black is printed in blue, choose Blue. | 1 Red, 2 Blue, 3 Green, 4 Black, 5 Yellow |
| Medium | Keep matching the ink as a cat crosses the moving word. The background shifts between two other colors and can match the misleading word. Still mode stops motion and keeps the background neutral. | Same five fixed controls |
| Difficult | Memorize four original positions and use them after the cards flip. | In 60-second games, answer both rows. In Zen, answer one question with two to four parts. |

### Reading a Difficult card

You have 3.5 seconds to memorize the numbers. In Zen, tap **Show cards** to flip early. A phone may show a two-by-two grid. Read across each row, starting at the top left. Once the cards flip, the new digits are decoys for finding the card.

If the original order was **1, 4, 2, 3**, original **2** is the third card. Use that position even if the card now shows a large **1**. Open **How to play** and choose **Explore a sample card** to highlight all 13 possible attributes.

| Prompt | What to look at |
| --- | --- |
| Card background | The color in the corners |
| Outer shape or its color | The largest geometric figure or its fill |
| Inner shape or its color | The small figure behind the digit or its fill |
| Visible number or number color | The digit in the middle or its ink |
| Color word, ink or background | The top word, its letters or its strip |
| Shape word, ink or background | The bottom word, its letters or its strip |

**60 seconds.** Answer either row first. Keys 1–4 select the upper row and 5–8 the lower row. You can change your selection until you answer the other row. Both submit together. Incomplete pairs do not affect your score or accuracy. Play advances after a 1.6-second review. The clock includes memorization and review.

**Difficult Zen.** A question might ask you to find the outer shape (2) and number color (4). Use the original numbers in parentheses. Sets 1–3 ask for two simple details. Sets 4–6 ask for three details from the full list above. From set 7 onward, each question asks for four details.

The 15-second clock starts when the cards flip. Tap a choice for the highlighted part, use the numbered shortcuts or type the answer on a physical keyboard. Tap a slot to edit it before the final answer submits the set. The bar turns red and the ticks sharpen in the last three seconds. **Pause** freezes the clock. You can mute sounds in the header or the pause menu.

Each part scores independently, with response time measured from reveal to final selection. Get every part right and the next memorization period starts immediately. A mistake or timeout lets you review the solutions and tap **Next set** when ready. At timeout, selections count and blanks are misses at 15 seconds. Finishing early discards the unfinished set. **Play again** restarts at set 1.

## Results and privacy

A correct answer earns `round(50 + 50 × scale / (scale + response_ms))` points. The scale is 1,250 ms for Easy and Medium, and 4,000 ms for Difficult. Mistakes score zero quality and subtract 25 points, with a floor of zero. Input within 100 ms of a new prompt is ignored to reduce accidental double taps.

**View results** shows accuracy, score, best streak and the average response time including mistakes. The quality chart rewards speed and accuracy. The speed chart measures response time, so lower is faster. Dots group consecutive answers in longer games. Dashed lines average earlier answers from the same difficulty and session type. The matching versus conflicting comparison uses correct answers only.

**History** keeps the 100 most recent completed games with at least one response in local storage. Use the **60 seconds** and **Zen mode** filters to compare timed scores and Zen streaks separately. Existing games stay in the timed group. For long Zen sessions, totals and trends cover the full session and individual details cover the latest 256 responses. Each browser, website origin and Android installation has its own history. Clearing site data or uninstalling the app removes that history. If storage is unavailable, the current tab still works. These are gameplay statistics, with no medical interpretation.

## Run locally

A current browser and Python 3 are enough. There are no npm dependencies or external assets.

```sh
python3 -m http.server 8080 --directory dist
```

Open [localhost:8080](http://localhost:8080). Run the test suite with Node.js 22 or later.

```sh
node --test tests/*.test.cjs
```

To make an offline, single-file copy, run `python3 tools/standalone.py` and open `build/MindGlitch.html`. File-based storage behavior varies by browser. The hosted app can also cache its assets after its first successful online load in a browser with service worker support.

## Install

- **iPhone and iPad** — Open the HTTPS site in Safari, tap Share and choose Add to Home Screen.
- **Android web app** — Open the HTTPS site in Chrome and choose Install app or Add to Home screen.
- **Android APK** — Download `MindGlitch.apk` from [GitHub Releases](https://github.com/afreenpoly/MindGlitch/releases). The optional `.sha256` file contains its checksum. The preview targets Android 15, sets Android 8 as the minimum installation version and expects a current Android System WebView. The APK embeds the HTML, CSS, JavaScript, art and fonts. It requests no internet permission.

The workflow uses an ephemeral preview key. Different runs produce different signatures, so switching builds may require removing the old preview and losing its local data. Preserve a private release key before distributing upgrades. Do not upload private keys to this repository.

For a local preview, install JDK 17, Android SDK platform 35, recent build tools, Python 3 and zip. Set `ANDROID_HOME` and run `bash tools/android.sh`. This creates and verifies `build/MindGlitch.apk`. The optional `MG_KEYSTORE` path is only for reusing the local preview key with its development password.

## Repository map

| Path | Responsibility |
| --- | --- |
| `dist/engine.js` | Word generation, timing and scoring |
| `dist/app.js` | Input, rounds, sound and navigation |
| `dist/cards.js` and `dist/challenge.js` | Four-card logic, rendering and interactive guide |
| `dist/results.js` | Charts, insights and local history |
| `dist/art.js`, `dist/logo.svg` and `dist/style.css` | Original vector art, responsive layout and motion |
| `dist/worker.js` and `dist/manifest.webmanifest` | Offline cache and web app installation |
| `tests/` | Node tests for rules, session transitions, history and assets |
| `android/`, `tools/` and `.github/workflows/` | Offline packaging, APK signing and emulator smoke test |
| `render.yaml` and [HANDOFF.md](HANDOFF.md) | Render static deployment and release checks |

DM Sans is bundled under the [SIL Open Font License](dist/fonts/OFL.txt).
