# NOTES

## Status

v0.1.0, 2026-12-24. The first full version: start, round, result, play again. Public since that day, unannounced; nobody but scripts
and automated touches has played it. The drawings are the final ones.

## Decided, and why

- **Grown up (28 Dec, my call):** night colours, Plus Jakarta Sans, faces of young adults; the jokes may have a crush and an ex
  in them, never a body, the couple, a custom or a religion (the ROADMAP rule stands). GDD part 11.
- **What is shared says gaming.men/piring (31 Dec, Adam):** the message, the copied link, the picture and the QR code. That page has the button
  that opens the game; a friend's challenge (`gaming.men/piring#m=...`) goes on into the game by itself (site/app.js of the gaming-men
  repository). The game itself stays at piring.admuiux.com, and links sent before go on working.
- **The QR code is fixed:** the address does not change, so src/qr.js holds the code itself and no QR library is loaded.
  Made with segno once; tests/qr.test.js checks its shape, and its reading was checked with OpenCV on the result picture.
- **A name, given before asked:** a box nobody fills stops nobody; the name is filled in and the player may change it.

- **Space bar = thumb (27 Dec, my call):** it goes through the same `holdWith`/`lift` as a finger, as a thumb named 'space' in
  `thumbs`, so the result's sleeping buttons and the pause treat it alike. Enter alone still goes on after a pause.
- **The song stays made in the page:** no recording, so nothing to license and nothing to download; dangdut by its
  instruments and grooves (GDD part 10). A plucked string by a looped delay cannot work in Web Audio: a loop is never shorter
  than 128 samples, so its notes came out wrong and it ran away into NaN; the guitar is a filtered pluck instead.
- **Food first (my note: the selling point is food that looks delicious):** gloss, warmer and deeper colours (a shader change on
  the food only), a warm lamp on the top of the pile (a SpotLight: our three.js has no PointLight), steam. The photo shows a
  tall pile's top six dishes up close. Still drawn food, not photographs: making it look truly real needs better dishes.

- **A rival beside the player (27 Dec, my call):** another guest with an Indonesian name plays the same round on the same
  rules (src/rival.js), with the round's seed, so the dishes and the camera are the same: a fair race at one buffet. It plays
  as a person: late to see the camera, taps early or late, balances only some dishes, looks away; it can spill or be filmed
  out. Its skill is chosen from the player's last five scores (`piring-kondangan.scores`), from a table measured with the
  same rules (`node tests/rival.test.js calibrate`): run it again after any change to TUNING. Since 1 Jan the table goes down
  to a median of 156 (it stopped at 520), and a first round aims at 225 (was 450): scripted beginners won about 1 first round in 5, now 2 in 3. It looks like a person (a name
  as people write it, a town, a face, a few words). The message and picture that are sent leave it out. **Changed 28 Dec,
  my call:** it now wears a green "online" dot and writes a chat after the round to bring the player back. That says
  more than before about a computer player, so the round says it plainly, in a small line under the heights: "lawanmu
  dimainkan komputer". **Changed 29 Dec:** now that real people can play, it is a robot called Bot, without a dot or that line.
- **Its pile in 3D** stands 60 behind the player's plane, in front of the buffet table (which begins 115 behind: at 280 the
  table hid it), made 1/size larger and moved up or down with the camera, so it is seen as large as the player's and every
  height of it at its line of the ladder. Flat, it is drawn smaller and pressed towards its top, so its top stays true.
- **The ladder of heights has no end:** a line every 60 px from 50 on, 21 names (my list, the wedding before it, space
  after it), then "Semesta ke-{n}". Placed on the scripted players' piles so that a first round passes about six lines and
  only the best reach the moon. A line comes about every four seconds of good play: each a name, a picture, a sound.

- **The player chooses the guest (27 Dec):** cowok, cewek or hijab, drawn young and round, as I asked for a cuter guest and a
  choice of a man or a woman. Hijab is the third choice because many young women who would play wear one. The choice is kept in
  `localStorage` and changes the face, the start picture, the 3D sleeve (batik or a lace kebaya with a gold bangle) and the sticker
  on the result picture. The rules know nothing of it.
- **The result picture** is since 29 Dec the pile alone in warm light: `takePhoto()` hides all but the plate and the dishes, moves the camera until
  the pile fills `PiringCard.FOOD`, and lays `PiringCard.backdrop()` behind it. The QR code was read back at 1080, 540 and 270 px wide.
- **Before that it was an invitation with a photo in it.** Gold border, kawung batik, the title, a photo set askew with the
  dishes as its subtitle, the guest as a sticker, the score on a gold ribbon. The photo is the pile in 3D as the round ended
  (`World3D.photo`), or the flat drawing when the round was flat. The text a chat may cut still stays between y 135 and 1215.
- **The photo is drawn on the screen's own canvas**, made the size of the photo for a moment, then copied and the screen drawn
  again in the same task. Drawn into a render target instead, every material compiled again for it (three.js makes other shaders
  without tone mapping): 0.9 s for the first photo. Now 25 to 45 ms, and its colours are the round's.

- **In 3D, under the words (27 Dec).** I found the flat game too basic, not addictive and not Indonesian enough. The round is drawn
  with three.js on its own canvas (`#world`), under the old canvas, which now only has the words, lines, hints and rings. The 3D
  camera's sharp plane is laid exactly over the 360 x 740 view (a perspective with its centre moved, not a turned camera), so a
  point of the pile is where the 2D code thinks it is, and none of the words had to move. `src/rules.js` did not change, so the
  scores and the scripted players stay as they were.
- **Sharp at the front, blurred behind**, as a phone films: the party is drawn at a third of the size, blurred, and stretched behind
  the sharp table, plate, dishes, trays and videographer. It also makes the far scene cheap.
- **One draw for each kind of dish** (instanced), with its own small painted texture, so a pile of 50 costs 6 draws. The far
  scene is merged into a few meshes for the same reason.
- **A slow phone gets less**: fewer pixels, then no shadows, decided from the frame times. Measured on a laptop's Intel UHD 620:
  57 fps through a whole round, also with the processor slowed 4 times; the worst frame 54 ms. Not measured on a real phone.
  At the lowest quality the far scene is drawn every other frame. Only when that is still under 10 frames a second for three
  windows of 2 s in a row does the round go on in the flat drawing, and the next round tries 3D again (twice, then this page
  stays flat). Nothing is stored. A phone that keeps up gets quality back with a new round. Without a graphics chip: flat.
- **3D comes back** (29 Dec 2026, my phone fell to flat): the limit was 25 frames a second and the tab remembered it. Now a lost
  WebGL context, or a browser with no graphics to give for a moment (after the camera), means flat until a new renderer on a
  new canvas takes over: after 0.3, 1.5, 5 and 15 s, when the page is seen or touched again, and after each round. The scene
  itself is kept. Coming back to the page also forgets what was slow or lost before. `?why` in the address writes on the screen
  what 3D did and why it went, also over a reload.
  `tests/world3d.test.js` plays this with the real three.js and a stand-in for its renderer; not tried on a real phone.
- **What counts as slow**: a pause, a new round or
  one long hiccup is not counted, and a steady 30 frames a second keeps 3D. `?3d` forces 3D for tests, `?flat` the flat drawing.
  The shadows go by their strength (`key.shadow.intensity = 0`, the map no longer drawn), never by `shadowMap.enabled = false`:
  that made the programs compiled at the start useless, and the cameraman's first visit after it linked 5 shaders in the round, a
  freeze of 0.9 to 1.4 s in 4 plays of 4 on an imitated phone; with the strength at 0 none are linked (28 Dec).
  Measured after it on an imitated phone (28 Dec, `be7c378` alone): no freeze at the cameraman's first visit in 6 rounds of 6,
  the longest gap 0.13 s. Drawing everything once at the start was tried too and left out, it brought nothing more.
- **The world is built in small pieces** (1 Jan 2027). In one go it froze a slow phone for about ten seconds, on the first screen and on a tap on
  Main. `makeScene` and `Set3D.build` are generators now: a dish, a few guests, a part of the tent each; `World3D.buildSome(8)` works for about 8 ms and
  `buildMore` in main.js goes on with `setTimeout 0`, so taps and frames come in between. The scene is made before the renderer, so graphics lost
  halfway take none of it along; a piece that breaks begins a new scene, so nothing is there twice. The objects, their order and the random numbers
  are as before (compared point by point with the version before). `makeRenderer` and `warmUp` have a turn each and are still long: compiling the
  shaders without waiting, and the light of the room in its own turn, come next. `init()` still does all in one go, for `?3d` and the tests only.
- **Main before 3D is ready** (`whenBuilt` in main.js): "Sebentar..." on the button, two seconds at most from the tap, then the round is flat. The renderer and the
  warming up are not begun in the last 1.2 s of that, as they cannot be stopped halfway. A phone without 3D waits for nothing. A round with a person
  (`Duel.begin`) starts at once, as it is followed from that moment; only a friend's finished score waits like the bot. The price: who is in a hurry on a slow phone plays a flat first round.
- **No building in a round, and no 3D in the middle of one.** `start3d()` does nothing while `mode` is 'play', whoever calls it, also the retry after lost
  graphics: until 1 Jan that brought 3D back within the round, now with the result or the lobby. A page out of sight builds nothing either.
- **Every shader is compiled at once** when the world is built, so nothing stalls later. A result that comes back with a page loaded anew is flat until its picture is made: building the world first made
  that late (`tests/return_check.py` caught it). Until 29 Dec it stayed flat until the next round, also in the lobby after it.
- **The game plays without the 3D files and without sound**: `food3d.js`, `set3d.js`, `world3d.js` and `sound.js` count like
  `count.js` for the inline loader. Without `vendor/three.min.js` or WebGL the round is the flat one.
- **Sound with Web Audio, no files**: nothing more to download, and the beat can speed up with the round. It starts with the tap on
  "Main" (browsers allow nothing sooner), stops when the page is left, and "Suara: mati" is kept.
- **Pas! in a row and the collection change no points.** They give a reason for one more round: the next title is named with what
  to do for it (`src/collection.js`, its hints in GDD.md part 7).

- **Plain scripts, not modules.** Browsers refuse modules opened from disk, and the game has to open both ways.
- **A script that does not arrive makes the page load once more by itself**, and if that does not help, the start screen says so, with
  "Coba lagi". Before, "Main" could be dead without a word. The code is inline in `index.html`, before every other file, as `main.js`
  can be the missing one. A note in `sessionStorage` keeps it to one reload in a row; a good load clears it, and without storage the
  message comes at once. A file in `src/` counts as needed, except `count.js`, `leaderboard.js`, `card-art.js` and `share-card.js`: the game plays
  without them, and an ad blocker may stop `count.js` for ever. A lost `styles.css` changes nothing either. When the reload itself is
  slow, the message comes after 3 s: Chrome stops the old page before `DOMContentLoaded`, so this cannot wait for that event.
- **A tap on "Main" while the scripts still load is kept**: the button says "Sebentar...", and the round starts by itself when they are
  there, if the last tap was less than 5 s ago and the start screen is still up. Later the button says "Main" again. Also inline.
- **Rules apart from drawing.** `src/rules.js` has no DOM. The tests, the scripted players and the page run the same file.
- **Three random sources from one seed**: dishes, camera, and how a dish happens to lie. A detail of the drawing can then
  never change the food. The design lists this for later; it cost three lines now.
- **The start and result screens are HTML, the round is canvas.** Real buttons, text that search engines and screen
  readers can read, and a layout that fits by itself.
- **A dish slides back onto the one below** when it lands past its edge, in the drawing only. The rules count its weight
  where it landed. Without it two dishes on opposite sides would hang in the air.
- **The plate tilts with the pile.** On a tall pile the plate is below the screen, so there the shake, the sweat and
  "Awas miring!" have to tell alone.
- **One source for the look**: `src/drawings.js` paints each thing around its own (0, 0). `src/art.js` keeps the pictures of
  them, `src/scene.js` puts them in place. It also has a pudding, which is not in the game.
- **Kerupuk, sate, pete and es campur are drawn flatter** than in `drawings.js` (`FLATTEN`), so that the dish above stands on them at
  the height the rules give. The rules did not change.
- **The party fades and sinks as the pile climbs**, into the sky with balloons and stars. All of it is kept as
  one opaque picture of the screen: with a see-through wall in every frame, up to 1 in 3 frames came late on a slow phone.
- **The bridal couple sits on both sides of the plate** (`pelaminan()` in `src/drawings.js`), so the pile never hides them, and their
  outlines are softer than those of the food. They are part of the wall's picture and do not move, so a frame costs nothing more.
  Not on the start screen, where the words and "Main" would lie over their faces. In the result picture only when the party is over:
  after a spill or the third time on camera there is no free place.
- **In the beam the wall gets darker and the light falls behind the pile.** Over the light wall a yellow beam could hardly
  be seen, and in front it took the color out of the dishes.
- **The ring fills in 24 steps**, each a picture, and turns red for the last 0.3 s. "Ambil dulu!" ends earlier, at 0.6 s.
- **The font comes with the game**: Lilita One, 12 KB, unchanged but for its packing (its licence keeps the name for the
  unchanged font). Until it has loaded another font is shown; then all words are measured and painted again.
- **"TERAKHIR!" waits at the edge of the screen**, as the dish turns golden while it is still partly outside.
- **Result buttons wait, dimmed, for a second and for 0.7 s without a tap or a thumb still down**, because the thumb is
  still playing when the result comes. Half a second was not enough: in 4 of 4 playtests a new round or the share menu
  opened by itself. They also wait for the result picture, at most 2.5 s and not once it failed: on a fresh page it came up
  to 0.5 s after the buttons, and a quick tap sent the text alone.
- **"Ambil dulu!" while the golden dish can still be taken, then "TAHAN!"**, as "TAHAN!" alone made new players hold and
  never take it. It stops 0.6 s before the beam, not when the dish is in the middle: a tap after that got the player filmed.
- **From second 40 "Ambil dulu!" becomes "Berani?"** (`dareFromSeconds`). By then the golden dish is still too far out to stay on
  the plate at the last safe moment, so an order to take it at once was wrong advice. The rules did not change.
- **The lean hint says when to tap, not where to place**: "Lewat piring baru ketuk" / "Ketuk sebelum piring" (it said "panah",
  the white arrow over the pile, until that was taken out on 28 Dec; the table below was measured then). The old words named a
  side of the plate ("Taruh agak ke kiri"), and a player had to work out that left means later. A scripted newcomer who misread
  the side scored worse than one who ignored the hint (456 against 682), so the words had to be clear before they came more often.
- **The lean hint comes with every "Awas miring!" and stays 1 s longer**, not once a round: that newcomer scored 1,081 instead of
  737. It is silent while the camera is about, because "ketuk" and "TAHAN!" would be opposite orders.
- **"Ketuk: ambil" stays until two dishes have landed**, not for 7 s: who has not tapped yet still needs it.
- **No word lies over another.** Height lines are drawn only below the hints, and "Pas!" stands behind the points, because the
  names of the lines have the left side. Only "Yah, jatuh!" still touches a name now and then: 1 s in 61 minutes of scripted play.
- **Leaving the page pauses the round, and a tap goes on after 1 more second of standing still.** The thumb that taps counts
  as the hold at once and takes no dish; the second is for who lets go, or comes back under the camera. It is always the same
  second, camera or not, so that the player learns it once. Losing the window's focus pauses too: at worst it costs one tap.
- **With two thumbs, one that is still down takes over when the other lifts.** Before, a player who held with the second thumb
  was filmed. `thumbs` in `src/main.js` also keeps the result's buttons asleep; `tests/two_thumbs_check.py` plays both.
- **21 titles, 7 of them from what is on the plate.** With the old eight, one title came in up to 82% of the rounds of a
  scripted style (counted on slightly older rules); now 36% at most. They use only what a round already counted, so the rules did not change.
- **Height lines on the wall** (`HEIGHT_LINES` in `src/scene.js`, GDD section 6): only the next one is shown ahead, and the result
  shows those still to reach above a small plate. The rules did not change.
- **The message starts with the plate and how the round ended.** Before, a spilled plate was sent with 😎.
- **The maker's line under the result sleeps with the buttons** (`#result.waiting #maker`): a thumb still tapping must not open Threads.
- **"Tantang teman" sends the result picture with the message** (`src/share-card.js`, `src/card-art.js`). It is made 0.35 s after
  the result shows, while the buttons still sleep, as a phone opens its share menu only right inside the tap. Not ready or
  failed: the text goes alone, by the share menu, else WhatsApp with the text filled in. Without a share menu the
  same tap also copies the link (`copyLink()` in `src/main.js`), before anything else, as a page behind WhatsApp cannot copy.
- **A browser that shares no files shows the picture first** (`#picture`, `openCover()` in `src/main.js`), as some browsers inside other
  apps may do: the player takes a screenshot, then "Kirim teksnya" sends the text alone. The words say screenshot, not long press:
  that works in any app. The buttons do nothing for 0.6 s, as they lie where the thumb has just tapped. Not seen on a real phone yet.
- **On iPhone and iPad the message is copied and the picture goes alone**: they drop the picture when text comes with it
  (WebKit bug 251500). The player is told to paste, but not after closing the menu.
- **The picture is a JPEG**, about 230 KB: a third of the PNG, and faster on a slow phone.
- **The picture's words come from `reachedLine()` and `describeRound()`** (29 Dec, GDD part 29); `standsOut()` is for the message alone now.
- **A title is a joke that only the player gets, so the line under it explains it to the friend.** Diet, Katanya, Donatur Kucing and
  Pemburu Porsi Terakhir name in `TITLES` what the picture and the message `tells`: no nasi, how many fell, how many last portions.
  With fewer than 2 dishes there is no such line, as before.
- **`og:url` is set.** If challenge links with their own parameters come later, check that sharing keeps the parameters;
  if not, `og:url` and the canonical link have to go.
- **Ten anonymous numbers are counted** (`src/count.js`, by the free counter Abacus; three of them for a round given to a friend, GDD part 31), each per address and Jakarta day: `opened`,
  `player` (the first round ever started in a browser), `finished` and `send` (a tap on "Tantang teman"). Nothing about the player goes along.
  Three more tell who comes back: `again` (the first round of a later day, once a day), `day1` (that day is the one right after the
  first) and `week1` (the first return, within seven days, once). The days of the first and the last round stay in the browser
  (`piring-kondangan.played`, `piring-kondangan.last-played`). `played` was only "1" before 30 Dec: such a browser counts as `again` alone.
  Only the two public addresses count, `piring.admuiux.com` and `piring-kondangan.vercel.app`: not a copy on disk, a local server or
  a preview. Browsers driven by a script are not counted, nor a browser that ever opened the game with `?uji`, until `?uji=off`.
- **The game never waits for the counter**, and `send` is counted by a listener of its own, after the one that opens the share menu.
  At first it was the first line of `sendResult()`: with `count.js` blocked, as an ad blocker may do, the share menu did not open.
- **The result comes back after WhatsApp** (`src/kept-result.js`). Browsers inside other apps may open wa.me in the game's own window, and
  Back then loads the page anew: the start screen came, and the result was lost. What the result needs of the round is now kept in
  `sessionStorage` just before WhatsApp opens, and shown again for 30 minutes, until a new round starts. The words are not kept but told
  again from the round. It is not counted again and does not touch the best score. That it was a friend's round is not kept: after such a reload
  a win is told as any round, and Main lagi asks "Lawan siapa?". It is kept as well whenever the player leaves the result screen.
  The price: on a computer, where WhatsApp opens in a tab of its own, loading the page again in that time shows the result too.

- **The leaderboard is one small file in Vercel Blob** (29 Dec, my call: a leaderboard before the release). `api/leaderboard.js` is a
  function beside the static page; the private store `piring-leaderboard` (Singapore) hangs on the same Vercel project, so there is
  no other account and no key to paste. Chosen over the database of admuiux.com, which needs a migration run by hand. Each write goes
  only over the version that was read (`ifMatch`), else it reads again. A preview writes to its own file.
  Once the file is above about 1 KB, a read gives a weak ETag (`W/"..."`), which `ifMatch` never accepts: no score was saved from
  29 Dec 22:50 WIB until `api/_store.js` took the `W/` off (31 Dec).
- **The free plan allows 2,000 writes a month, then shuts the store for 30 days**, reading too. So the page sends a round only when it is
  better than what the player sent that day (or the name or guest changed), and the server stops writing at 1,500 in any 31 days (the handles may take 300): the
  board stands still then, but is shown. Many more players than that: move it to a database table; only `api/_store.js` knows of Blob.
- **What a round claims is checked against the rules** (`isPossible` in `api/_board.js`): the dishes in their order give the lowest and the
  highest score, and the time how many can have come past. After a change to TUNING nothing needs doing: it reads `src/rules.js`.
  It cannot tell a cheat who makes up a believable round; that needs the round played again from its taps.
- **A round that did not arrive is kept on the phone** and goes out when the game or the board is opened, on a later day too. It then
  counts for "Hari ini" of the day it arrives: the server does not know when it was played, and a date of the phone's could be made up.
- **A rude word is looked for in each word of a name**, and in scraps of up to three letters put together ("a s u", "anj ing"). Whole
  words are never joined: that made "Tamu" of Bang Satria and Dian Jingga. "ngen tot" gets by: take it off by hand, below.
- **Kept on the server:** name, guest, score, and hashes: of a random number the browser made, and of the address with a salt that is
  thrown away each day (for the limit of 150 writes a day). Browsers driven by a script never send, but `?uji` testers do.
- **Playing against a person** (29 Dec, my call): `api/play.js` keeps what goes on in the Runtime Cache of Vercel, which needs no account
  and no key; the handles are in `handles.json` in the Blob store. Asked every 2 to 8 s, not a socket: an open socket would burn the free
  memory hours that admuiux.com shares. The cache may answer with something 1 to 2 s old and may forget: so each seat is written by
  one phone, and everything is asked again. The free plan has 200,000 writes a month for all our sites, so the game stops at 5,000
  a day (about 70 to 80 matches, or 160 people who wait for nobody; in a simulation 30 to 60 matches when a page has been open since
  midnight, as the online number takes from the same share); then "Lagi penuh", and the bot goes on. A wait gets slower after five asks and ends after 90 s. The limit a minute is a player's; an address has a wide one, because a party shares one wifi.
- **Who is online** (29 Dec): an open page says so every ten seconds (`online` in `api/_duel.js`). Each server instance counts in its memory, and
  once a minute at most puts its list together with the others' in one entry of the Runtime Cache: 1 write and 2 reads a minute
  (now and then one more of each), however many play, at most about 1,440 writes a day for each instance out of our 5,000; none
  when nobody is there. From half of the day's share on it stops and the rest is for matches. Each asking is one function call. The list
  has short hashes and times and is gone after 2.5 minutes. The caches of two instances may differ for a minute. Somebody who sends
  made-up player numbers could push the count up; it is only a number to look at. The answer leaves out the one who asks.
- **Who looks for an opponent, told to the others** (29 Dec): the same `online` answer has the names from the lobby (`seekers`), with a short hash,
  never the secret ticket. An instance reads the lobby every 10 seconds at most, 5 while somebody is in it, however many ask: up to 8,640
  reads a day for each instance if somebody is always there, out of our 28,000. An open page makes 6 function calls a minute instead of 1.
  A yes is `accept`: it leaves a `call` for the seeker, and the seeker's own next `find` takes it, so that only one can win; 2 writes, and 1 read more
  per ask of somebody who waits alone. Past half of the day's share the number is gone, and the question only reaches players on the same server
  instance; past 85% "Cari lawan" itself says it is full. A phone with an older copy is found but not asked.
- **The jokes under the titles** (`line` in `src/results.js`) are on no screen since GDD part 24; they are kept in case the picture wants them.
- **A code of ten letters:** the first six are the round (the seed), the last four the room. A link has the code, the score, the guest, and
  the name only when the player wrote their own; behind a #, so no server log has it.
- **The score in a match is what the phone says.** It is not checked against the rules; only the leaderboard is.
- **Take a name off by hand:** `vercel blob get production/leaderboard.json --access private`, take the lines out, `vercel blob put` it back.

## What the scripts scored

2,000 rounds a style, as measured by `npm test`. Medians may differ 5% from the design, percentages 4 points.

| style | score (design) | length (design) | spilled (design) | filmed out (design) |
|---|---|---|---|---|
| careful | 1,678 (1,678) | 75 s (75) | 15% (15) | 0% |
| bold | 2,481 (2,481) | 75 s (75) | 15% (15) | 0% |
| greedy | 2,480 (2,480) | 75 s (75) | 15% (15) | 2% (2) |
| bold, slow reactions | 2,209 (2,209) | 75 s (75) | 23% (23) | 0% |
| taps at anything | 497 (497) | 29 s (29) | 24% (24) | 76% (76) |
| first time, cannot balance | 681 (681) | 43 s (43) | 84% (84) | not in the design |

## Does obeying the lean hint save the plate?

Scripted players with real touches in Chrome, on an emulated phone (320x568 and 360x740), not people. Each leaned the plate until
the hint came, then placed five more dishes: 10 to 35 px past or before the arrow, as the words say, or exactly at the arrow.
Back = no spill and the warning off at the end. Upright = the lean also under half of where the warning starts.
Two sets of other rounds, 10 rounds a cell in each; a cell shows set 1 / set 2.

| plate heavy on the | player | back | upright | spilled |
|---|---|---|---|---|
| right ("Lewat panah baru ketuk") | obeys | 9 / 10 | 4 / 7 | 0 / 0 |
| right | taps at the arrow | 1 / 0 | 0 / 0 | 0 / 0 |
| left ("Ketuk sebelum panah") | obeys | 7 / 7 | 4 / 2 | 1 / 0 |
| left | taps at the arrow | 0 / 0 | 0 / 0 | 9 / 10 |

Together, who obeyed got the plate back in 16 of 20 rounds (1 spill), then 17 of 20 (no spill). Between the sets the scripted player
was changed to let a dish go by when it is too late to do what was meant, because in two rounds of set 1, one of them the spill, it
tapped past the arrow while the words said before it.

In the three rounds of set 2 that were not back, the plate had lost about a third of its uneven weight, but the limit gets stricter during
the first 30 s, so the warning was still on. A heavy lean takes more than five dishes to undo.

## What went wrong

- `tests/picture_check.py` and `tests/share_check.py` made the picture again in their own way, without the guest or the photo, so
  the new picture looked like "another picture". `pictureOptions(round)` in main.js is now the one way to make it, for both.

- The first hints for the titles were written from memory and were wrong for seven of them (a dish title needs 5 of that dish
  and the most of any; *Tamu Pihak Siapa?* is a score under 400). They are now checked against `src/results.js`, and the test
  wants each in GDD.md.
- Coming back from WhatsApp lost "Gelar baru!": the result came back, its new title did not. It is kept in `sessionStorage` now.
- Displacing a three.js sphere or extrusion tore it open: their corners are separate points. They are welded first (`welded`).

- The first drawing kept the plate flat while the pile leaned, so the bottom dish stood with one corner in the air.
- "TERAKHIR!" stayed at the left edge after its dish had left. It now goes when the dish can no longer be taken.
- After being filmed once, the next warning came without "TAHAN!": the mark of the last beam was still set.
- A round smiled away to the end was sent as "tumpah". The round ended right (`party`), but the message for an empty plate
  knew only "filmed" and took everything else for a spill. Each way to end has its own line now.
- After "BRUKK!" the screen still said "TAHAN!": the camera stays where it was when a round ends, and the words asked only
  the camera. `tests/scene.test.js` now reads the words on the screen without a browser.
- The browser check first ran all sizes in one process and hung. Each size has its own process now.
- Since the maker's line, the result did not fit at 320x568. Screens up to 639 px high now get a tighter card, and the browser
  check asks for the maker's line in sight too.
- The result picture was hard to follow for who had not played. "Diet, Katanya" stood above "zuppanya aja 10", because the most
  taken dish came first; two other titles were not explained at all. Dishes spilling to the left flew over REC, which now stands on
  the empty side, and REC touched "BRUKK!", which is now a little smaller. "Dikit / Lagi Padahal" was broken in the wrong place: a
  no-break space holds "Dikit Lagi" together. On the result screen the maker's line was lost in the lace, and has a dark backing now.
- Painting the plate of the result a second time made its place half a pixel taller, as the size of the last painting stretched it.
  `paintOn()` now lets go of the old size before it measures.

## Checking what is shared

`python tests/share_check.py [address] [--ending caught|spilled|party] [--save picture.jpg]` plays a round in Chrome, taps
"Tantang teman" and looks at what a stand-in for the share menu gets. Without an address it takes this folder.
It also measures that REC, "BRUKK!" and the guest do not touch, whichever way the plate spills.

`python tests/return_check.py [address] [--shots folder]` sends from a stand-in for an app's own browser, presses Back and compares the
whole result, its plate, the message and the picture. Also: a page the browser kept whole, a share menu, refused storage, old or broken JSON.

`python tests/picture_check.py [address] [--shots folder] [--base folder]` looks at the cover with the picture at three screen sizes:
layout, double taps, sending, closing, the next round, and share menus that refuse, fail or are closed. `--base` takes a copy of the
game from before the cover and compares what a phone that shares files gets.

## Making the pictures again

`icon.png` (180x180) is drawn by `tools/preview.html` with the game's own art. The `preview.png` (1200x630) it draws is
the old flat one: the one in use is a photo of the 3D round, so do not overwrite it with this:

```sh
chrome --headless=new --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=2000 --window-size=1200,630 --screenshot=preview.png "file:///FULL/PATH/tools/preview.html"
chrome --headless=new --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=2000 --window-size=180,180 --screenshot=icon.png "file:///FULL/PATH/tools/preview.html#icon"
```

## Left

- The counter has not yet been seen counting at the real Abacus: so far every call was answered on this computer.
- A try on a real Android phone and an iPhone: the share menu with the picture, WhatsApp, vibration, and opening from inside other apps.
- People: is "piring" in the lean hint understood as the plate's middle, is the last portion tempting, is 0.15 s fair, does a spill feel like your own fault?
- `docs/demo.gif` still shows the first drawings, and the flat round: it needs filming again in 3D.
- The 3D round on a real phone: frame rate, heat, and whether the blur and the lamp read on a small screen.
- Sound on a real phone: an iPhone on silent plays no Web Audio; the beat's loudness against the effects.
- The 3D photo on a real phone: how long it takes, and whether the picture stays under 400 KB with a very tall pile.
- Listen on a phone's speaker: is the song too busy, too quiet next to the sounds of the round?
- People: do they race the rival, and does losing to it bring them back or put them off?
- People: do they choose a guest, and does the new picture make friends tap the link?
- **Questions about a seeker** (30 Dec): `MS.asks`, `gap`, `rest` and `quiet` in `src/duel.js` say how long one stands (the ring in `styles.css`, `run-out`, must say the same), how long none comes, when the same
  person may come again and how long the bell stops them. With the bell off the inbox is not read either.
- **The chat** (30 Dec): `api/_chat.js`, `api/chat.js`, `src/chat.js`, `chat.json` (the switch), and `join` in `src/duel.js`; one commit, so `git revert` takes all of it out.
  All messages are one entry in a Runtime Cache namespace of their own. Its share is 500 writes and 4,000 reads a day, counted apart from the matches'
  5,000 and 28,000; together they stay under the free plan's 6,600 and 33,300 a day. The leaderboard's Blob store is never used. The counts are
  about right: an instance that stops may forget up to 4 writes and 50 reads. A message is 1 write, a challenge that is taken 3, and every fifth write 1 more:
  about 400 messages a day. The open chat reads every 5 to 12 seconds for all together, the dot once a minute (1,440 a day at most), so the reads last
  about 4 to 13 hours of open chat, busy or calm. Function calls: 15 a minute with the chat open, 1 in the lobby. Two messages at the same moment on two instances: the lost one is written once more.
  The sender is a short hash of the player's number; addresses are only in memory, for the limits. Somebody who clears the browser is a new sender, so
  hiding and the limit for each player do not stop them; the limit for each address does.
- **The player's own photo** (30 Dec): `src/photo.js`, one commit, so it can be reverted alone. A new JPEG of 256 px through a canvas (so without the
  place and time in the file), in `localStorage`. `look` stays the drawn guest, and is all that is ever sent; `ownFace()` in `src/scene.js` is only for drawing.
  `tests/photo.test.js` checks what goes out with a photo on.
