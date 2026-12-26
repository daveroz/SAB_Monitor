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

The app is drawn in [Nova](https://github.com/daveroz/Nova_Visuals) as of 26 December 2026 (since 3.1): black and
steps of warm grey (Nova's muted, earthy palette since 3.2), no frames. What can be tapped sits on a lighter ground, what's chosen on a lighter one still with its
word in ecru (which is for words and figures only); burnt sienna fills the main action and a round button that's on; the
open tab is clay on the cards' near-black; what floats over the map (the legend, the panels, the round buttons) is kept apart from it by its shadow,
never a line. Every button with words is a pill; round buttons are discs. Sage means "fine"; clay with a word means
"needs a look" (rain now, a station raining near you); the stations' triangles are Nova's too since 3.3.1
(`public/marks/`: the IDIGER's shape and ranges, lit at the foot, in Nova's families a little deeper so that neighbouring ranges differ at 18 px), and the base map is turned to
warm charcoal, a step lighter than the head and the bar.

Type is Futura 100 in its four cuts, at Budgetwise's sizes: Bold for the page's title (34) and buttons, Text Medium
for labels, section titles (13) and switches (12), Text Book for what's read (rows 16, details and notes 13), Medium,
the display cut, for figures. The page's margin, rows, switches (44 px tall) and dialogs are Budgetwise's.

- The map (since 4.0) fills the screen down to the tab bar. The head lies over it: kicker, the page's title, a line, and
  the refresh button opposite; under it the map comes out of black with no edge. The map's buttons go on in a column
  under the refresh button; on rain, the radar's switch (live or animated; the half in use says its time) is beside the title,
  whatever else is open.
- The foot: a bar, edge to edge on the tab bar, on the tab's light (Nova's one sweep from the top right: rain navy,
  temperature sand, humidity spruce) with what matters now: the nearest station's reading under a clay label (tap it to
  open that station; without your location, to find it), then the city's average, lowest and highest, or for rain how many
  stations have rain and today's most. The app opens with only the bar.
  - Tap the bar and the legend opens under it: where those were read, and the ranges as one-line rows, each with a bar of
    how many stations are in it; tap one to see only those. Hidden with a range chosen, a line says which, and clears it.
  - Tap a station and it takes the legend's place: its locality and how far it is, its name, its reading, its last six
    hours (rain added up every half hour as columns, temperature and humidity as a line; touch or slide to read a moment)
    and three facts. The map moves so the station is in the middle of what's left, its triangle larger with an ecru edge.
    Tap the bar to hide it to one line, tap the line to open it again; the X lets it go.
- The map's panels (the base map, the radar) are cards with section titles, settings as rows with their switch.
- The six hours come from the SAB as the station opens (`ServletLecturas`). When it has none or doesn't answer, the panel
  says so: nothing is ever drawn that isn't a reading.

Changing tab, a white light glides along the tab bar and the head puts itself together: the title wipes in, the
kicker and the line light up, all within 1.2 s of the touch. A round button's
edge lights once round. Buttons, tabs and switches give a light tick (the phone's own touch feedback, so it follows the
phone's setting). Every chart starts with Nova's brief flash, at its speed. With "remove animations" on, nothing moves.

- `src/index.css`: Nova's tokens and kit (its `tokens/nova.css`, prefixed `nv-`): cards, dialogs, buttons, readings,
  lists, the switch, the slider, the tab bar; Tailwind's colours and corners mapped to Nova's.
- `src/nova/`: `motion.js` (Nova's motion, as in Nova_Visuals), `kit.ts` (the tick, the touch's time, the head
  assembling, a line being drawn), `Segmented.tsx` (the switch: tap or swipe), `Chart.tsx` (the columns and the line;
  the readings behind them are sorted in `src/utils/history.ts`). `public/light/`: the three lights, as Budgetwise's.
- `assets/android-native/FeelPlugin.java`: the tick, through Android's haptic feedback.
- `public/fonts/`: Futura 100 (Text Book, Text Medium, Bold, Medium), never in the repository: it's a licensed face,
  so `.github/futura100.tar.enc` holds the four cuts locked with AES-256 (the same web cuts as Budgetwise's) and the
  APK build unlocks them here with the `FUTURA100_KEY` secret, the same one the other Nova apps use. Without them (a
  local build, a build without the secret) the app shows Jost (`public/fonts/jost/`, an open face drawn after
  Futura).
- The page: `Header.tsx` (the head), the map with its round buttons and panels (`SABMap.tsx`), the
  foot panel and its legend (`FootPanel.tsx`), a station in it (`StationDetails.tsx`), and the tab bar (Lluvias,
  Temperatura, Humedad) in `App.tsx`.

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

A weather radar in Nova 2's app icon family (the same family as the trip planner's, LotoLab's, Worldly's…): two range
rings and the sweep in one white line, on the family's light in teal. `scripts/make_icon.py` draws it with `scripts/app_icon.py` (Nova_Visuals' `tools/app_icon.py`; numpy and
Pillow) and writes the adaptive icon's layers, its themed (monochrome) version and the older launchers' icons into
`assets/android-icons/` (which `scripts/android-setup.sh` copies into the Android project), and the web app's icons
into `public/`. Run `python3 scripts/make_icon.py` from the repository root after changing it.

The version (`package.json`) becomes the Android app's version name and code.

## Changes from the web/AI Studio version
- Removed `server.ts` (Express proxy). Radar list/frames and SAB calls are now direct.
- Live radar is the latest frame from the IDIGER list; falls back to a bundled image.
- Removed the unused AI-diagnosis, PWA-install and old MapView components
  (the diagnosis needed a server-side Gemini key; never ship that key in an APK).
- Leaflet CSS is bundled instead of loaded from unpkg.
