# SAB Bogotá (IDIGER) — Android app

Standalone Android build of the SAB web app (React + Leaflet) using Capacitor.
No server is needed: sensor data comes from `app.sab.gov.co` and radar frames from
`evp.sire.gov.co`, both via native HTTP (no CORS). If the sensor API is down the
app falls back to the bundled station data, as before.

## Build the APK

**GitHub Actions (no local setup):** every push to `main` builds the app and puts the APK at
**https://github.com/daveroz/SAB-Monitor/releases/download/latest/SAB_Monitor.apk**, which always
has the newest build. Each run's **Actions** page also has `SAB_Monitor.apk` to download directly,
not inside a zip. You can start a build by hand from Actions → "Build APK" → Run workflow.

Every build is signed with the same key, so each new APK installs over the last one and keeps
the app's data. The key lives in the repository secret **`SIGNING_KEYSTORE_BASE64`** (Settings →
Secrets and variables → Actions): the keystore file, base64-encoded, with password `android` and
alias `androiddebugkey`. Without the secret, builds are signed with a throwaway key and aren't
published. If the phone says **"package conflicts with an existing package"**, the copy on it was
signed with another key (an older build): uninstall it once and install the new APK.

**Locally** (Node 22, JDK 21, Android SDK):

    npm install
    npm run android:apk
    # → android/app/build/outputs/apk/debug/app-debug.apk

Install on a phone: allow "install unknown apps", then open the APK.

## The look: Nova

The app is drawn in [Nova](https://github.com/daveroz/Nova_Visuals), since 5.1 in its Black lake, split 60 / 30 / 10: black (page
`#000000`, cards `#0A0B0B`, what can be tapped `#141616`), a pale spruce (`#C6D9D7`) for words and figures only, and chestnut
(`#795652`, words on it `#E3EEED`; `#B9908C` for
lines) for what's chosen, the main action and the open tab. No card is coloured. The stations' triangles (`public/marks/`: the
IDIGER's shape and ranges, lit at the foot, in Nova's families) keep their colours, and so do the columns of rain; the line of temperature
and humidity is chestnut.

One curve, 12 px, for every shape that stands on its own, 8 inside a switch; pills and discs for buttons. Type is Futura 100 in
its four cuts, in Nova's seven sizes (44, 34, 22, 16, 14, 12, 11). Since 5.7 capitals are for titles, tabs and buttons, and sentences for all
that's read. Book is for what's read, Medium for main figures (22 and up), tags and tabs, Demibold for titles, sections and what's chosen,
Bold for a button's words. A button is words or an icon, never both.

Since 5.2 its measures are Budgetwise's: 16 inside every card, 4 from a label to its figure, 12 between two things, icons 16 (22 in
the tabs), a switch in a card 6 round. The type is set to the pixel: `MainActivity.java` keeps the phone's own font size out of it.

- **The map is the picture** the other apps have behind the top of a page: corner to corner from the very top, under the
  phone's status bar (`MainActivity.java` tells the page how tall that is). Esri's dark tiles go through one curve
  (`NIGHT` in `SABMap.tsx`): a deep grey, a step lighter than the cards on it, the city a step lighter, its real streets a faint
  grey, so nothing on it competes with the stations. Names of places and streets come in only up close (from zoom 14).
  Under the clock the map melts (`Melt.tsx`, since 5.6; Nova's): in a strip that ends 22 px under the status bar its streets stretch
  toward the top edge and run together, easing in from nothing, and the shade takes them into the dark.
- **No page has a title.** Right under the clock, one plain card (`NearCard.tsx`): the station nearest to you (tap it to open it;
  without your location, to find it), when the data came, and beside it the city's average, lowest and highest, or for rain how many
  stations have rain and today's most.
- Under the card, on the map: on rain, the radar's switch (live or animated; the half in use says its time), and the round
  buttons down the right side, in a second column when there's less room.
- **The solid foot** (`FootPanel.tsx`) rises over the map halfway behind a switch: the ranges, each its triangle and how many
  stations are in it. Tap one to see only those.
  - The button beside it opens the legend: a row for each range, with its figures, its name and a slim bar of how many
    stations are in it, then where the lowest and highest were read.
  - Tap a station and it opens in the same place: its locality and how far it is on the switch's line, then its name, its reading,
    its last six hours (rain added up every half hour as columns, temperature and humidity as a line; touch or slide to read a
    moment) and three facts. The map moves so the station is in the middle of what's left, its triangle larger with a pale edge.
- The map's panels (the base map, the radar) are cards with section titles, settings as rows with their switch.
- The six hours come from the SAB as the station opens (`ServletLecturas`). When it has none or doesn't answer, the card
  says so: nothing is ever drawn that isn't a reading.

Changing tab, a light glides along the tab bar and the card puts itself together: its words light up and its figures roll in digit by
digit, as a car's speed does and as in Bóveda (`Figure.tsx`), all within 1.2 s of the touch. A figure that changes while you watch (each
minute's readings, another station) rolls from the old one to the new; the digits that stay the same stay still. A round button's
edge lights once round. Buttons, tabs and switches give a light tick (the phone's own touch feedback, so it follows the
phone's setting). Every chart starts with Nova's brief flash, at its speed. With "remove animations" on, nothing moves.

- `src/index.css`: Nova's tokens and kit (its `tokens/nova.css`, prefixed `nv-`): cards, dialogs, buttons, readings,
  lists, the switch, the slider, the tab bar; Tailwind's colours and corners mapped to Nova's.
- `src/nova/`: `motion.js` (Nova's motion, as in Nova_Visuals), `kit.ts` (the tick, the touch's time, the card
  assembling, a line being drawn), `Segmented.tsx` (the switch: tap or swipe), `Figure.tsx` (a figure whose digits roll), `Chart.tsx` (the columns and the line;
  the readings behind them are sorted in `src/utils/history.ts`).
- `assets/android-native/FeelPlugin.java`: the tick, through Android's haptic feedback.
- `public/fonts/`: Futura 100 (Text Book, Medium, Demibold and Bold, Medium for figures), never in the repository: it's a licensed face,
  so `.github/futura100.tar.enc` holds the five cuts locked with AES-256 (the same web cuts as Budgetwise's) and the
  APK build unlocks them here with the `FUTURA100_KEY` secret, the same one the other Nova apps use. Without them (a
  local build, a build without the secret) the app shows Jost (`public/fonts/jost/`, an open face drawn after
  Futura).
- The page: the card over the map (`NearCard.tsx`), the map with its round buttons and panels (`SABMap.tsx`), the foot and
  its legend (`FootPanel.tsx`), a station in it (`StationDetails.tsx`), and the tab bar (Lluvias, Temperatura, Humedad) in
  `App.tsx`.

## Spanish and English

The app speaks Spanish when the phone is set to Spanish (any region) and English otherwise (since 3.5), notifications
included. On Android 13 and later its own language can be set in Settings, Apps, SAB Monitor, Language. There's no switch
in the app. What the SAB sends (stations, localities, technologies) stays as it comes.

- `src/i18n.ts`: the English for every phrase (the Spanish is the key) and which language to show; `src/i18n.test.ts`
  checks none is missing: `node --test src/i18n.test.ts`.
- `assets/android-native/Lang.java`: the notifications' words, and the phone's language for the page.

## The temperature and humidity notification

A notification that stays in the shade with the temperature and humidity at the stations nearest to you (and their
localidad), kept current with the app closed. It's the notification of a foreground service
(`WeatherService.java`), so Android keeps the app running and lets it use the network in Doze:

- It refreshes every 5 minutes: an exact alarm wakes the phone for it (`RainAlarm.java`), with the service's own timer
  and a 15-minute WorkManager job (`RainWorker.java`) behind it, and right away when the screen comes on if the last
  refresh is over 2 minutes old. Its time shows how old the readings are.
- It follows you: the service listens to Android's low-power position (Wi-Fi and cell towers, plus any fix another app
  gets) and refreshes as soon as you're 250 m from where its stations were picked. `Locations.java` keeps the best
  recent position (the app's own GPS fix while it's open, or a newer one from Android).
- A station that has stopped reporting (no reading in 3 hours) is skipped for the nearest one that still reports.

The first time the app has your location it asks, once each, for location "all the time" (so the service can follow
you even after a reboot, before you open the app again) and to turn off battery optimisation for the app (so Android
doesn't hold back the refreshes). Some phones (Xiaomi, Huawei, Oppo, Samsung…) also have their own battery saver: set
SAB Monitor to "no restrictions" / allow autostart there if the notification still stops updating.

## The app icon

A weather radar, since 5.5: see-through rings on the app's dark teal, a white beam from the middle to the rim and one rose
echo, exactly centred; the same family as Budgetwise's, the trip planner's and Worldly's. `scripts/icon.cjs` draws it
(Playwright and its Chromium) and writes the adaptive icon's layers, its themed (monochrome) version and the older launchers' icons into
`assets/android-icons/` (which `scripts/android-setup.sh` copies into the Android project), and the web app's icons
into `public/`. Run `node scripts/icon.cjs` from the repository root after changing it.

The version (`package.json`) becomes the Android app's version name and code.

## Changes from the web/AI Studio version
- Removed `server.ts` (Express proxy). Radar list/frames and SAB calls are now direct.
- Live radar is the latest frame from the IDIGER list; falls back to a bundled image.
- Removed the unused AI-diagnosis, PWA-install and old MapView components
  (the diagnosis needed a server-side Gemini key; never ship that key in an APK).
- Leaflet CSS is bundled instead of loaded from unpkg.
