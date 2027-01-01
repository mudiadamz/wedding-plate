# Piring Kondangan: game design (24 Dec 2026)

One sentence: pile your plate as high as you can at a wedding buffet, smile when the camera looks, and dare to grab
the **last portion** just before its light comes on.

Base: the playable sketch. What is not named here stays as in the sketch. Words on screen are Indonesian, as written.
Numbers were tried with scripted players only (2,000 rounds a style), never yet by a person.

## The loop
Dishes slide past. Tap: the dish near the middle drops on the plate. Hold: a calm smile, nothing drops.
Camera passes: hold, or be filmed; 3 times filmed ends the round. A lopsided pile tips over. 75 s at most.

## Rule changes (build in this order: 1 to 5)

## 1. The last portion (why the camera matters)
In the sketch holding is a pause: a player who watches is never caught. Now each camera visit brings a temptation:
take it early (safe, off-centre) or wait for the middle (more points, may be filmed).
- First camera visit (second 8) is plain: it teaches the hold.
- From the second on: when the camera is due, draw `jitter` ONCE (0.9-1.1); `warn` = warning time x jitter. The camera
  WAITS until a dish passes `x = speed * (warn - goldenLead)` (no further than `speed * 0.05` past it). That dish turns
  golden and the warning starts. The wait is at most about 1.5 s.
- `goldenLead: [0.6, 0.15]` over the ramp: early in a round it reaches the middle 0.6 s before the beam, so whoever does
  what "Ambil dulu!" says can take it and hold again; late in a round 0.15 s before it, a real risk. `goldenFactor: 3` (points x3, still x1.5 if
  centred). `game.golden` counts the ones that landed.
- `goldenSteady: 0.4`: taken off centre it pushes the pile only 40% as much as another dish. People told to hurry tap
  early; without this they spilled sooner than those who ignored it (scripts: 32 s against 53 s).
- Look: gold serving tray, sparkle, `TERAKHIR!` above it. The dish itself does not change.

## 2. The camera cue
- Cameraman slides in, "Kamera datang!", `navigator.vibrate(30)` where the phone has it.
- A ring round the red lamp fills during the warning, red for the last 0.3 s. Full ring = beam. The player must be
  able to read how much time is left.
- Beam shorter: `beamSeconds: [0.9, 1.1]` (sketch 1.3-1.7: too long with nothing to do).

## 3. The dishes, nothing floats
| dish | halfWidth | height | weight | points | how it stacks |
|---|---|---|---|---|---|
| kerupuk | 40 | 10 | 0.7 | 10 | flat and light, safe anywhere |
| nasi | 38 | 21 | 1.6 | 12 | flat on top, the calm base |
| sate | 46 | 9 | 1.1 | 15 | widest and thinnest |
| bakso | 33 | 20 | 1.5 | 18 | a small bowl, middling |
| rendang | 36 | 18 | 2.1 | 22 | heavy: tips fast when off-centre |
| ayam | 34 | 16 | 1.6 | 16 | ayam goreng: knobbly, middling |
| telur | 30 | 15 | 1.4 | 17 | telur balado: small and round |
| mie | 37 | 16 | 1.5 | 14 | mie goreng: soft, a good middle |
| pete | 34 | 8 | 0.6 | 25 | thin and light, many points for so little |
| martabak | 40 | 15 | 2.0 | 24 | wide and heavy |
| escampur | 26 | 30 | 2.4 | 30 | es campur: a tall glass, narrow, most points |
| mendoan | 40 | 9 | 0.8 | 10 | tempe mendoan: wide, thin and light, as safe as kerupuk |
| lumpia | 42 | 11 | 1.1 | 15 | rolls: long and flat |
| siomay | 34 | 18 | 1.5 | 18 | dumplings under peanut sauce, middling |
| kambing | 38 | 18 | 2.1 | 22 | kambing guling: ribs, as heavy as rendang |
| ikan | 44 | 14 | 1.6 | 17 | ikan bakar: a long whole fish |
| klepon | 29 | 15 | 1.3 | 17 | small round balls on a leaf |
| onde | 30 | 16 | 1.4 | 17 | onde-onde: small and round |
| gado | 36 | 15 | 1.4 | 14 | gado-gado: soft and wide |
| ketupat | 34 | 17 | 1.6 | 14 | two diamonds, a firm middle |
| udang | 33 | 9 | 0.7 | 24 | thin and light, many points |
| lapis | 35 | 16 | 1.9 | 24 | kue lapis: flat on top, heavy |
| pempek | 38 | 15 | 2.0 | 24 | wide and heavy, in cuko |
| dawet | 23 | 30 | 2.3 | 30 | es dawet: the other tall glass |

Each round offers eleven of these: part 22.

`height` is the stacking height, a little smaller than the drawing, so the dish above sinks in and nothing floats.
The sate drawing moves down 5 px; the nasi gets a flat top at least 44 px wide.

## 4. A spill you saw coming
| lean against the limit | what is seen |
|---|---|
| from 62% | "Awas miring!" (at y 190, so it never covers "Kamera datang!" at y 150), dishes jiggle, the face sweats |
| over 100% | plate rim flashes red, the pile shakes 4 px; it spills only after `spillGraceSeconds: 0.35` over the limit |
| over 125% (`spillAtOnce: 1.25`) | spills at once |

Under "Awas miring!" (y 220, size 22), every time and for 1 s after it: `moment > 0` "Lewat piring baru ketuk", else
"Ketuk sebelum piring" (until 28 Dec "panah", for a white arrow over the pile, now gone: part 12). The plate is the middle; dishes come from the right, so later is further left. The words
name what the thumb does, not a side of the plate. Not shown while the camera is about: then the screen says to hold.

## 5. Getting harder
`leanLimit: [0.75, 0.50]` over the first 30 s (its own ramp), `rampSeconds: 60`, `partySeconds: 75`,
`partyWarningSeconds: 65`.

| second | speed px/s | dish every s | camera gap s | warning s | beam s | lean limit |
|---|---|---|---|---|---|---|
| 0 | 95 | 1.45 | 7.5 | 2.0 | 0.9 | 0.75 |
| 15 | 115 | 1.35 | 6.5 | 1.78 | 0.95 | 0.63 |
| 30 | 135 | 1.25 | 5.6 | 1.55 | 1.0 | 0.50 |
| 45 | 155 | 1.15 | 4.6 | 1.33 | 1.05 | 0.50 |
| 60-75 | 175 | 1.05 | 3.6 | 1.1 | 1.1 | 0.50 |

## 6. How high it is
Dashed lines on the wall, behind the pile. Only the next one is shown ahead, white; once passed it turns gold, the same words
with "!" come up in the second line from the top (y 112), and the phone gives a short buzz. "Ambil yang emas! Poin x3" is
never replaced by it.

| pile, px | words |
|---|---|
| 150 | Setinggi kue |
| 350 | Setinggi pengantin |
| 550 | Setinggi tenda |
| 750 | Lewat janur kuning |
| 850 | Nyampe tiang listrik |

No word lies over another. A line is drawn only from y 252 down: above it the banner, the lean warning and its hint have the
screen, so the next line comes up about one dish after the last one was passed. Its name is left out while "TERAKHIR!" is at
the same height. "Pas!" stands behind the points, on the right ("+22 Pas!"): the left belongs to the names of the lines.

The result shows the lines still ahead in the empty room above a small plate: a first round ends with something to reach.
A plate that fills its frame has none.

## 7. In 3D, with sound, and a reason for one more round (27 Dec 2026)
My note, 27 Dec: the flat drawing was too basic, not addictive, and not Indonesian enough to hook Indonesian players. The rules
did not change (the scripted players score the same); how the round looks and sounds did, and what the result gives to go for.

**The look.** The round is 3D (three.js, `src/food3d.js`, `src/set3d.js`, `src/world3d.js`), under the canvas of words. The
camera's sharp plane is the old 360 x 740 view, so every word, line and hint stands where it stood. Behind the plate, sharp: the
buffet table with chafing dishes, a stack of plates, flowers and a kerupuk tin with its glass front. Behind that, blurred as by a
phone camera: the tent (tenda) with its satin ceiling, string lights and valance, guests in batik, kebaya and hijab (some with
plates, a queue to shake hands with the couple), round tables, the organ tunggal with its singer and coloured lamps, the couple
on their pelaminan before a carved gold wall, janur kuning at the entrance. Climbing past the tent: its roof of white and light
blue peaks (tenda biru), the kampung, a mosque, coconut palms, power poles with their tangle of cables, an evening sky.
- The six dishes are modelled: a dome of rice with fried shallots, a white and a pink kerupuk, three skewers of sate in peanut
  sauce, bakso in the bowl with the red rooster (ayam jago), dark rendang with a chilli and a lime leaf, a zuppa cup under its
  pastry. The plate is porcelain with a gold rim, held by a hand in a batik sleeve.
- The videographer comes on foot (behind the passing dishes, the table hides his legs) while the pile is low, as a drone once
  it is high. His lamp lights the pile in the beam, and the party goes dark around it.
- Without WebGL, without three.js, or with `?flat` in the address, the round is drawn flat as before.
- A slow phone gets fewer pixels, then no shadows: measured over two seconds of play.

**Sound** (`src/sound.js`, made with Web Audio, no files): a dangdut koplo beat (kendang, bass, organ, suling) from 116 to 138 beats a
minute over the round, muffled under the beam. A thud for each dish (crunch for kerupuk, a ring for a bowl), a note higher for each
Pas! in a row, a sparkle for the last portion, "suit suit" whistles at each height line, the shutter's "cekrek" when filmed, a cat for
a dish that falls, BRUKK and breaking plates for a spill. It starts with Main and can be turned off: "Suara: nyala" / "Suara: mati".

**Pas! in a row** changes no points. From the second: "Pas! x{n}", larger each time. At 3, 5, 8 and 12 in a row: "Mantap!",
"Rapi banget!", "Tangan arsitek!", "Nggak masuk akal!".

**The collection.** Every title a player gets is kept on the phone. The result says "Gelar baru!" for a first time, how many of the 21
("{n}/{total} gelar"), and which to go for next: "Incar berikutnya: {title} ({hint})", or "Semua gelar sudah kamu kumpulkan!". Under
Main: "Skor terbaik {score} · {n}/{total} gelar". Close to the best score (within 30%): "Kurang {n} poin dari skor terbaikmu".
The next title is the first not had in this order that is not a score the player is past, with its hint (a hint is short: an earlier title in results.js can still come first):

| title | hint |
|---|---|
| Anak Kos Naik Level | skor 400 |
| Pejuang Prasmanan | skor 1.000 |
| Duta Pete | pete seperempat piring, minimal 4 |
| Sultan Rendang | rendang seperempat piring, minimal 4 |
| Juragan Kerupuk | kerupuk seperempat piring, minimal 4 |
| Karbo Garis Keras | nasi seperempat piring, minimal 4 |
| Kesayangan Katering | skor 1.700 |
| Tim Bakso | bakso seperempat piring, minimal 4 |
| Bos Sate | sate seperempat piring, minimal 4 |
| Muka Tanpa Dosa | 20 lauk sampai bubar, tanpa ketahuan |
| Pemburu Paha Ayam | ayam goreng seperempat piring, minimal 4 |
| Tim Es Campur | es campur seperempat piring, minimal 4 |
| Penguasa Mendoan | tempe mendoan seperempat piring, minimal 4 |
| Bandar Lumpia | lumpia seperempat piring, minimal 4 |
| Tim Siomay | siomay seperempat piring, minimal 4 |
| Raja Kambing Guling | kambing guling seperempat piring, minimal 4 |
| Kapten Ikan Bakar | ikan bakar seperempat piring, minimal 4 |
| Sobat Klepon | klepon seperempat piring, minimal 4 |
| Kolektor Onde-Onde | onde-onde seperempat piring, minimal 4 |
| Ahli Gado-Gado | gado-gado seperempat piring, minimal 4 |
| Lebaran Kepagian | ketupat seperempat piring, minimal 4 |
| Bos Udang | udang seperempat piring, minimal 4 |
| Arkeolog Kue Lapis | kue lapis seperempat piring, minimal 4 |
| Wong Kito | pempek seperempat piring, minimal 4 |
| Tim Es Dawet | es dawet seperempat piring, minimal 4 |
| Arsitek Prasmanan | 15 kali Pas! |
| Pecinta Balado | telur balado seperempat piring, minimal 4 |
| Bos Martabak | martabak seperempat piring, minimal 4 |
| Tim Mie Goreng | mie goreng seperempat piring, minimal 4 |
| Dikit Lagi Padahal | tumpah setelah detik ke-60 |
| Pemburu Porsi Terakhir | ambil 6 porsi terakhir |
| Donatur Kucing | jatuhkan 4 lauk atau lebih buat kucing |
| Artis Video Nikahan | ketahuan kamera 3x |
| Diet, Katanya | 10 lauk, semua jenis ada kecuali nasi |
| Viral di Grup Keluarga | ketahuan kamera 3x, padahal sudah 18 lauk |
| Numpang Senyum | sampai pesta bubar, tapi lauknya kurang dari 3 |
| Legenda Kondangan | skor 2.700 |
| Piringnya Kaget | tumpah sebelum detik ke-20 |
| Tamu Pihak Siapa? | skor di bawah 400 |

## 8. Your own guest, and a picture worth sending (27 Dec 2026)
My note, 27 Dec: the guest should be cuter and young enough to draw young players, they should choose a man or a woman, and the
picture they send should look better and invite more.

**The guest.** Drawn round and young: a big head, big shining eyes low on the face, blush, a small mouth. The player chooses on
the start screen ("Pilih tamumu"): "Cowok" (a modern fringe, a batik shirt), "Cewek" (long hair with a fringe and a jasmine clip,
a pink kebaya with lace) or "Hijab" (a dusty pink hijab with a brooch). The choice is kept on the phone, and the guest is the same
everywhere: the face in the corner of the round (hungry, smiling for the camera, shocked),
the hand that holds the plate in 3D (a batik sleeve, or a lace kebaya sleeve with a gold bangle), and the sticker on the result
picture. Nobody is the joke for how they look or dress: the guest is funny for what they put on their plate.

**The result picture** (1080 x 1350) is made like a wedding invitation: the colour of how the round ended, deepening outwards,
with kawung batik over it and a gold border with diamonds at its corners. On it: the game's name between gold flourishes, the
title large, then a photo of the player's own pile, set a little askew like a print: in 3D as the round ended (standing, falling
with BRUKK!, or under the videographer's lamp), or drawn flat when the round was flat. REC and the corners of a viewfinder are on
it, and the dishes line is its subtitle. The guest the player chose is stuck on its corner as a sticker, smiling or shocked,
away from where the dishes flew. Under it the score and the dare on a gold ribbon, then the address, then the maker.

## 9. A rival beside you, and heights without end (27 Dec 2026)
I asked for a race against another guest with an Indonesian name, who plays like a person, and for heights that go on:
gedung, Monas, Gedung BRI, Menara Eiffel, Petronas, Burj Khalifa, Jaya Wijaya, Everest, awan, the moon, and so on.

**The ladder.** (Since 28 Dec longer, with growing gaps: part 12.) A line every 60 px of pile from 50 px on (`LADDER` in results.js), each with its own small picture. The first
five are the wedding, then the town, the world's towers, the mountains, the sky and space; after the last name it goes on as
"Semesta ke-2", "Semesta ke-3" and so on, for ever. Placed on the scripted players' piles: a first round reaches about Setinggi
gedung, a careful one Puncak Jaya Wijaya, a bold one Puncak Everest, the best rounds the moon.

| line | words |
|---|---|
| 1-5 | Setinggi kue, Setinggi pengantin, Setinggi tenda, Lewat janur kuning, Nyampe tiang listrik |
| 6-10 | Setinggi gedung, Setinggi Monas, Setinggi Gedung BRI, Setinggi Menara Eiffel, Setinggi Petronas |
| 11-15 | Setinggi Burj Khalifa, Puncak Jaya Wijaya, Puncak Everest, Tembus awan, Sampai bulan |
| 16-21 | Sampai Mars, Lewat Jupiter, Lewat Saturnus, Keluar tata surya, Sampai Andromeda, Ujung semesta |
| then | Semesta ke-{n} |

Passing a line says its name with its picture in the second line from the top, as before. The result lists
"Piring {height}" (Piring Setinggi Monas), and the result picture shows the highest line passed, with its picture, under the player's name, large and with a dark edge: it is read in a chat, 240 px wide.

**The rival.** (Who it is changed on 29 Dec: the bot, or a real person, part 17.) It fills its own plate a step behind the player on the left, on the same rules, from the same buffet: the
same dishes and the same wedding camera (rival.js plays it with the round's seed). Its pile is drawn as large as the player's
and its top as high on the screen as its height, so the lines measure both. Its face stands over its pile; its name and score
stand at the top left ("{name} {score}"), gold while it leads.

It plays as a person: it sees the camera late, its taps are early or late, it balances only some dishes, it looks away now and
then; it can spill or be filmed out. How well is chosen each round from the player's last five scores, now a little above,
now a little below, so either may win. Who scores 200 meets a bot that scores about 200: it sees the camera later still, aims worse
and looks away more, and is never made to lose. A first round, with no score yet, aims at 225, so that a beginner wins it more often
than not. It says a few words now and then, at most every five
seconds:

| when | words |
|---|---|
| the round starts | semangat!, gas!, laper bgt, halo!, yuk!, siap! |
| it takes the lead | duluan ya, kejar dong, hehe |
| the player takes the lead | eh cepet amat, tunggu!!, wkwk jago |
| it spills | yahhh, tanganku licin, NOOO |
| the camera films it | ketahuan, aduh kamera |

When the player's round ends first, the rival's is played to its end at once. The result says
"Menang lawan {name} ({score})", "Kalah dari {name} ({score})" or "Seri sama {name} ({score})". The message and the picture that are sent do not
name it: friends see the player's own plate. (Since 28 Dec it wears a green dot and writes after the round: part 11.)

## 10. The space bar, a fuller dangdut, food that looks delicious (27 Dec 2026)
My call. On a computer the space bar is the thumb: a short press takes a dish, a held one is the smile, as a tap and a
hold on a phone; it also goes on a paused round. With a mouse the start screen says so under Main:
"Di laptop: Spasi = ketuk, tahan Spasi = senyum". The rules did not change.

**The song** is a dangdut that turns koplo, still made in the page (no sound files): two bars of suling and kendang to open,
a verse on the dangdut guitar over the dangdut groove (tak, dhut with its bend, ketipung), the suling answering, a kendang fill,
then the reff in koplo with guitar and a high suling, and round again from the verse. Electone, bass and tamborin under it,
in a small room. It still speeds up from 116 to 138 beats and goes muffled under the beam. `Sound.render(seconds)` makes it
into a sound file without a speaker, to listen to and for tests/keys_check.py.

**The food sells the game** (my note: its selling point is food that looks delicious). Sauces and glazes shine (rendang's oil,
the kecap on the sate, the butter on the zuppa's pastry, the broth); the food's colours are a little deeper and warmer than
painted and glow a little of their own, so they stay rich in shade; a warm lamp lights the top of the pile; the hot dishes
steam. The result's photo of a pile taller than six dishes shows its top six up close, large enough to want to eat; the tag
on the picture tells how high it went.

## 11. Grown up, a name, the rival who writes, a QR code (28 Dec 2026)

My note: the game looked childish; it is for young adults, and it can have attraction in it. So:

**The look.** A kondangan at night: deep plum, gold and warm light instead of pastel and orange. The letters are Plus Jakarta
Sans (made in Jakarta, by Tokotype; OFL), heavy and tight, instead of the round Lilita One. Buttons are slim gold pills, the
result is a dark glass card. The three guests are drawn as young adults dressed up for a wedding, an illustration rather
than a sticker: true proportions, brows that carry the mood, almond eyes. The cowok has a textured cut with a side fringe and
a deep blue batik shirt; the cewek long dark waves, a gold clip and a sage kebaya; the hijab a dusty-rose pashmina pinned at
the side. Hungry is a smirk with the tongue at its corner and one brow up; calm, the smile for the camera with the eyes
closed; shock, brows up and an open mouth. The ring round the face still says the mood: gold, green, red. The share
picture's title is clean white and gold on a soft shadow, without the thick outline. Attraction comes in the jokes: the
crush and the ex are at the same wedding: "Sibuk senyum ke gebetan, lupa ngisi piring.", "Belum sempet nyapa gebetan, udah tumpah."
, "Masuk video tiga kali. Gebetan nonton semua.", "Piringnya segunung, papasan mantan tetap kalem."

**A name.** The start screen asks "Namamu", already filled in: a first name for the guest chosen and a number (yoga77),
changed with the guest until the player writes their own, then kept on the phone. It stands under the score in the round,
"{name} · {n} lauk", and at the top of the share picture: "{game} · {name}".

**The rival is there.** (The bot only, and without a green dot since 29 Dec: part 17.) Three seconds after the result comes up, it writes: its face
in the top right corner and a slim bubble beside it, with one line: its name stands in the result already, and Main lagi is the button below.
The bubble may cover the heading, never the title or the score: people read and screenshot those just then. After six seconds
only the face stays. A tap on it is a new round. The line depends on who won. It won: "Cuma {score}? 😏 Aku {theirs}. Berani lagi?",
"Hehe menang 😜 Sekali lagi, {you}?", "Aku tunggu revans-nya ya 😎", "{theirs} vs {score}. Kurang dikit tuh, gas lagi!", and
when the player spilled "Yah tumpah 😂 padahal udah tinggi. Lagi?", "Piringnya ambruk wkwk. Coba lagi, aku tungguin", or was
filmed out "Ketahuan kamera mulu wkwk 📸 Lagi yuk", "Kamu masuk video nikahan 😂 sekali lagi?". The player won: 
"Gila {score} 😳 Sekali lagi, aku pasti bales!", "Curang ya?? 😤 Rematch, {you}!", "Oke kamu jago. Tapi sekali lagi dong 🙏". A tie:
"Seri?! 😳 Tanding ulang yuk", "Sama persis {score}, kok bisa. Lagi!". It greets with "gas!", "laper parah", "halo!",
"jangan kalah ya", "siap!", "mabar yuk".

**The heights stay at the edge.** No more dashed lines across the screen: a short tick at the left edge for each height,
and the name of the next one only, small, with its landmark. Reaching one is still told in the middle.

**A QR code.** Many people here do not type an address. The share picture has the game's QR code at the bottom right on a
white card, "SCAN & MAIN"; the score, the address and the maker move left of it. On a computer the start screen shows it in
the corner: "Lebih seru di HP. Scan, lalu main." The code is made once (src/qr.js: version 2, M) and is checked to read
back as the address. The link in the message stays: in WhatsApp it is the way in.

## What the scripts scored
| style | median score | median length | ends by spilling |
|---|---|---|---|
| careful (leaves the last portion) | 1,654 | 75 s | 6% |
| bold (takes it early) | 2,440 | 75 s | 7% |
| greedy (waits for the middle) | 2,435 | 75 s | 6%, filmed out 2% |
| bold, slow reactions | 2,223 | 75 s | 11% |
| taps at anything | 506 | 29 s | 20%, filmed out 80% |
| first time, cannot balance | 746 | 45 s | 78% (6% over before second 20) |

Measured again on 29 Dec with the menus of part 22 (before: 1,648 / 2,437 / 2,428 / 2,207 / 508 / 752).
Measured on 28 Dec with the eleven dishes of part 12 (before: 1,678 / 2,481 / 2,480 / 2,209 / 497 / 681, spilling 15%
for the good players): the light, flat pete makes piles a little steadier.

The sketch had good players spilling in 76% of rounds; the goal was at most half. People will likely do worse than
scripts: if first rounds often end before second 20, raise the 0.75 first.

## Result screen
The first title that fits:
| # | when | title | line under it |
|---|---|---|---|
| 1 | the party ended, fewer than 3 dishes | Numpang Senyum | Senyum doang, lupa ngisi piring. |
| 2 | score >= 2,700 | Legenda Kondangan | Pengantinnya sampai hafal mukamu. |
| 3 | no nasi | Diet, Katanya | Nggak ambil nasi. Yang lain diambil semua. |
| 4 | one dish | by the dish, table below | |
| 5 | at least 4 dishes fell off, and 18% of all that dropped | Donatur Kucing | Yang jatuh banyak, kucingnya kenyang. |
| 6 | filmed 3 times, 18 dishes or more | Viral di Grup Keluarga | Piringmu lebih sering disorot daripada pengantin. |
| 7 | filmed 3 times | Artis Video Nikahan | Masuk video tiga kali, sekali pun nggak senyum. |
| 8 | 15 centred or more | Arsitek Prasmanan | Numpuk lauknya rapi, kayak pakai penggaris. |
| 9 | last portions >= 6 | Pemburu Porsi Terakhir | Yang antre di belakang tinggal dapet kuahnya. |
| 10 | spilled at second 60 or later | Dikit Lagi Padahal | Pestanya udah mau bubar, piringnya duluan. |
| 11 | score >= 1,700 | Kesayangan Katering | Masakannya laku gara-gara kamu. |
| 12 | the party ended, never filmed, 20 dishes or more | Muka Tanpa Dosa | Piringnya segunung, di video senyum terus. |
| 13 | score >= 1,000 | Pejuang Prasmanan | Antre sekali, piringnya udah kayak gunung. |
| 14 | spilled before second 20 | Piringnya Kaget | Belum juga duduk, udah tumpah. |
| 15 | score >= 400 | Anak Kos Naik Level | Hari ini nggak makan mie dulu. |
| 16 | the rest | Tamu Pihak Siapa? | Makan dulu, kenalan belakangan. |

Titles 3 and 4 come from what is on the plate, so two friends get different titles and a player can hunt one on purpose.
Count the dishes that stayed on the plate; in a round that ended in a spill, the pile just before it.
- "one dish": the kind with the most dishes, if it has at least 4 AND at least a quarter of the pile (5 and 30% until 28 Dec: with eleven dishes it almost never came). On a tie the one later in
  the dish table (more points).
- "no nasi": at least 10 dishes on the pile, no nasi, and every other kind of that round's menu at least once.

| one dish | title | line under it |
|---|---|---|
| kerupuk | Juragan Kerupuk | Kriuknya kedengeran sampai pelaminan. |
| nasi | Karbo Garis Keras | Nasi ditimpa nasi, yang penting kenyang. |
| sate | Bos Sate | Abang satenya sampai pegel ngipas. |
| bakso | Tim Bakso | Salaman bisa nanti, bakso keburu abis. |
| rendang | Sultan Rendang | Ibu katering udah ngelirik dari tadi. |
| ayam | Pemburu Paha Ayam | Paha atas habis, semua curiga ke kamu. |
| telur | Pecinta Balado | Pedesnya sampai keringetan di foto keluarga. |
| mie | Tim Mie Goreng | Jauh-jauh kondangan, tetap makan mie. |
| pete | Duta Pete | Salaman sama pengantin, pengantinnya mundur. |
| martabak | Bos Martabak | Martabak di kondangan? Cuma kamu yang nemu. |
| escampur | Tim Es Campur | Panas-panas kondangan, yang dicari esnya. |
| mendoan | Penguasa Mendoan | Setengah matang, sepenuh hati. |
| lumpia | Bandar Lumpia | Rebungnya wangi, pengantinnya kalah wangi. |
| siomay | Tim Siomay | Bumbu kacangnya nambah terus, malunya enggak. |
| kambing | Raja Kambing Guling | Antrenya paling panjang, kamu paling depan. |
| ikan | Kapten Ikan Bakar | Tinggal duri, kucingnya pun kecewa. |
| klepon | Sobat Klepon | Gulanya muncrat ke batik orang. |
| onde | Kolektor Onde-Onde | Wijennya nempel sampai foto keluarga. |
| gado | Ahli Gado-Gado | Katanya makan sayur, bumbunya sekilo. |
| ketupat | Lebaran Kepagian | Kondangan orang, kamu udah ketupatan. |
| udang | Bos Udang | Kulitnya numpuk di piring sebelah. |
| lapis | Arkeolog Kue Lapis | Dimakan selapis-selapis, yang antre nunggu. |
| pempek | Wong Kito | Cukonya diminum, nggak pakai malu. |
| dawet | Tim Es Dawet | Penjualnya sampai kehabisan santan. |

Scripted players, 9 styles of 2,000 rounds: no title comes in more than 36% of the rounds of any style. People have not
been counted yet; look first at the limits of Donatur Kucing and Viral di Grup Keluarga then.

In the picture a title is at most 2 lines of 14 letters.

On screen: heading, title, score, line, counts, the pile, **Kirim ke grup** (main), **Main lagi**, "Salin link".
Heading: "Yah, tumpah semua!" / "Ketahuan terus!" / "Pestanya bubar!".
Counts: after a spill "Tadinya {n} lauk", else "{n} lauk di piring"; "Porsi terakhir: {n}";
"Ketahuan kamera: {n}x". Scores written the Indonesian way (1.337).

## The picture and the message (first version: no challenge link)
Picture 1080x1350: "Piring Kondangan", the title very big, the player's own pile as a frame of the wedding video,
"{n} lauk di satu piring", "Skor {score}. Bisa ngalahin?", the game's address, and small under it "Dibuat oleh admuiux.com".

Message: the plate and how the round ended, then the score, the link alone on the last line. Sent in the player's name to
groups with parents in them, so it never says "gue".
```
{n} lauk di satu piring, terus tumpah semua 😭
{score} poin, dapet gelar "{title}". Ada yang bisa lebih?
{link}
```
The first line is `{n} lauk di satu piring` and one of these:
| on the plate | spilled | filmed 3 times | the party ended |
|---|---|---|---|
| nothing stands out | `, terus tumpah semua 😭` | `, kerekam kamera nikahan 3x 😭` | `, padahal dateng sendirian 😎` |
| something stands out: that, then | `. Terus tumpah 😭` | `. Kerekam kamera juga 😭` | ` 😎` |

What stands out: first what explains the title, as friends in the group did not see the round. Diet, Katanya:
`, tapi nggak ada nasinya`; Donatur Kucing: `, {lost} lagi buat kucing`; Pemburu Porsi Terakhir: `, porsi terakhirnya aja {golden}`.
Else `, {dish} semua` (one kind only), `, {dish}nya aja {most}` (the "one dish" of the titles), or
`, tapi nggak ada nasinya` (10 dishes or more, no nasi).

Other first lines:
| when | words |
|---|---|
| the party ended, 43 dishes or more, nothing stands out | {n} lauk di satu piring, katanya cuma mau icip-icip 😌 |
| the party ended, fewer than 10 dishes, nothing stands out | Pestanya udah bubar, piringnya cuma isi {n} lauk 😭 |
| fewer than 2 dishes, spilled | Baru 1 lauk, piringnya udah tumpah 😭 |
| fewer than 2 dishes, filmed | Belum sempet ngisi piring, udah kerekam kamera 😭 |
| fewer than 2 dishes, the party ended | Semenit senyum terus ke kamera, piringnya lupa diisi 😭 |

In the picture, "{n} lauk di satu piring" is left out with fewer than 2 dishes. When something stands out, that replaces
"di satu piring": "{n} lauk, tapi nggak ada nasinya".

Sending words: "Teksnya udah disalin. Tempel di bawah gambar, ya." / "Link disalin." / "Salin link ini:"
Android shares picture and text together; iPhone: copy the text first, share the picture alone.
Picture not ready or failed: the text goes alone, and nothing is said about it.
A browser that shares no files: a cover shows the picture, "Gambarnya nggak bisa ikut dari sini. Screenshot dulu, ya!", with
**Kirim teksnya** (the text goes alone) and "Tutup" (back to the result).

## All words while playing
| when | words |
|---|---|
| start | Piring Kondangan / Ketuk: ambil / Tahan: senyum / Main |
| playing | Ketuk: ambil (until two dishes have landed) / Senyum... / Ambil dulu! (golden dish still to take, until 0.6 s before the beam) / Berani? (the same from second 40, `dareFromSeconds`: tapping at once is too early, waiting for it is a risk) / TAHAN! / Meleset! / Pas! / Yah, jatuh! / Awas miring! |
| paused | Ketuk buat lanjut (page left during a round) / Siap-siap... (the second before it goes on) |
| camera | Kamera datang! / Ketahuan! / Aman! |
| first golden dish of a round | Ambil yang emas! Poin x3 |
| golden dish landed | Porsi terakhir aman! |
| end of round | Pestanya mau bubar! / BRUKK! |

The first round teaches itself: these hints appear when they are needed, no text page. Once the round is over, no word tells
the player what to do any more.

## Picture, preview and buttons
- The first line of every message is what happened on the plate, never the game's name or the score.
- The link's preview picture carries the line "Bisa ngalahin temanmu?" under the game's name.
- "Skor terbaikmu!" sits right under the score.

## Done when
- A whole round at 360x740: Main, play, score, Main lagi.
- No dish seems to float; the ring and `TERAKHIR!` are read at 360x740 and 320x568.
- The plate is seen tipping before it spills, and a watchful player who goes for the last portion can be filmed.
- A test on the game's own rules gives the medians in the table above (5% either way).

## To look at in playtests
Is the last portion tempting? Does obeying "Ambil dulu!" feel fair on a phone, and the late 0.15 s still a dare? Is the ring clear? Does a spill feel like your own fault?
Does a first round teach itself from the hints alone? Is "piring" understood at once as the plate's middle, over the pile?

## Later (after the release)
The same daily round for everyone needs three random sources from one seed (dishes, camera, drawing tilt).

## 12. Indonesian food only, a ladder that never ends, more guests (28 Dec 2026, later)

My note: more Indonesian dishes, and only Indonesian ones; the heights came too quickly and did not feel endless; more guests to
choose; a plate too wide for one dish; on a wide screen the play should stay in its column; no white triangle; Main and Main
lagi should call to be pressed. So:

**Indonesian food only.** The zuppa is gone. New: ayam goreng, telur balado, mie goreng, pete, martabak and es campur, each
drawn in 3D as the rest (food3d.js) and flat (drawings.js): two drumsticks and a thigh with kremesan and sambal, three eggs in
red balado, a nest of glossy noodles with a fried egg, two pete pods with sambal and prawns, slices of martabak manis with
their filling and sprinkles, a footed glass of shaved ice, syrup and milk over jelly and avocado. The dish table above has
their numbers; the names the player reads are in `dishNames` (words.js): ayam goreng, telur balado, mie goreng, es campur.
Each has its title and line (table above): Pemburu Paha Ayam, Pecinta Balado, Tim Mie Goreng, Duta Pete, Bos Martabak, Tim
Es Campur, so there are 26 titles. The food's own glow is now its colour, so that plain parts no longer shine white. The
rival's skill table was measured again on the new dishes.

**A ladder that never ends.** The gaps grow: the first line at 60 px of pile, then 75, 80, 85 px more and so on (`LADDER`:
first 60, step 75, grow 5), so a first round passes three or four lines, a great one reaches Monas, and each line after
is a little further than the last. 34 names, Indonesia first, then the world, the sky and space; then "Semesta ke-{n}" for
ever. The next one to reach always stands under the score, in gold with its picture: "Berikutnya: {height}". New pictures:
a palm, Jam Gadang, GWK, the Suramadu bridge, Autograph Tower, a volcano, a plane, a space station, Palapa.

| line | words |
|---|---|
| 1-5 | Setinggi kue, Setinggi pengantin, Setinggi tenda, Lewat janur kuning, Nyampe tiang listrik |
| 6-10 | Setinggi pohon kelapa, Setinggi Jam Gadang, Setinggi Patung GWK, Setinggi Monas, Setinggi Jembatan Suramadu |
| 11-16 | Setinggi Gedung BRI, Setinggi Wisma 46, Setinggi Menara Eiffel, Setinggi Autograph Tower, Setinggi Petronas, Setinggi Burj Khalifa |
| 17-23 | Puncak Bromo, Puncak Merapi, Puncak Semeru, Puncak Rinjani, Puncak Kerinci, Puncak Jaya Wijaya, Puncak Everest |
| 24-28 | Tembus awan, Sejajar pesawat, Sampai stasiun luar angkasa, Sampai satelit Palapa, Sampai bulan |
| 29-34 | Sampai Mars, Lewat Jupiter, Lewat Saturnus, Keluar tata surya, Sampai Andromeda, Ujung semesta |
| then | Semesta ke-{n} |

**More guests.** (The grid became a slider on 29 Dec, part 15.) Thirteen, in a grid four to a row that scrolls up and down under "Pilih tamumu"; the second row shows its
top, faded, so it is plain there are more. Each is a cowok, a cewek or a hijab (for the arm in 3D and the name given): Cowok,
Cewek, Hijab, Kacamata, Bob, Navy, Gondrong, Sanggul, Sage, Peci, Kuncir, Turban, Jas. Two skin tones. The rival is dressed as
one of its kind, so the guests are not all alike.

**The plate** is for one dish: about a third narrower, a little wider than the widest dish.

**A wide screen** keeps the play in its column: the passing dishes come in and go out just past its edges, and the height
ticks stand at its left edge; the party behind still fills the window.

**No triangle** over the pile: the lean hints now name the plate, "Lewat piring baru ketuk" and "Ketuk sebelum piring". **Main and Main lagi** beat like a heart, with a glint running across now and then; Main
lagi also glows gold. Not while the result is still coming in, and still for those who ask for less motion.

## 13. The player on the right, a food photo to send, faces that shine (28 Dec 2026, evening)

My note: the player's own score stood on the left, where the other guest's belongs; the faces could be more attractive; losing a
heart should be felt; the face belongs right of the middle, a little lower; the picture to send should look like a food photo
someone posted, the food large; the heights at the edge get their pictures; holding to smile should be seen. So:

**The top of the screen.** On the right, the player: the score, the hearts under it, then "{name} · {n} lauk". On the left, the
other guest: its name and score (gold while it leads), and under it the next height with its picture.

**A lost heart** swells, cracks in two and its halves fall apart; the other hearts shake and the edges of the screen flush red.
The last heart left beats.

**The face** stands at the bottom right of the middle, beside the arm; the hints are written to its left. While the player holds
to smile it grows by a third, rises, glows green and has sparkles going round it, and "Senyum..." is written larger, in green.

**The faces** are lit from the top left: soft shading on the skin, a light on the forehead and the nose, glossy hair, larger
eyes with a coloured iris and two lights, a winged liner for the women, a blush, a smile that shines; behind them the tent's
lights out of focus, and a fine light ring inside the mood's.

**The heights at the edge** each have their picture beside the tick once passed; the next one has it at the top, by its name.

**The picture to send** (until 29 Dec; now part 29) is a food photo: the 3D photo fills the whole picture, taken from above and close on the top six dishes (four until 28 Dec: the title covered the lowest), the rest of the pile going on behind the title,
warmed and darker in the corners. On top, as on a post: the player's face in a ring, "{game} · {name}", and under it how high
the plate came, with its picture. At the bottom, over a dark fade: the title, the dishes ("{n} lauk di satu piring"), the
score and the dare on the gold ribbon, the address, the maker and the QR code. REC is there only when the camera caught the
player or the plate spilled, with "BRUKK!" on the side away from the flying dishes.

**Face shapes** (later the same evening, on my call: the faces were all the same oval). Each guest has its own of six:
oval, round, square jaw, heart (a pointed chin), long and diamond, and no two guests of a kind share one: Cowok square, Kacamata
round, Gondrong long, Peci diamond, Jas oval; Cewek heart, Bob round, Sanggul oval, Kuncir diamond; Hijab oval, Navy round,
Sage heart, Turban long. The ears follow the width of the face (`FACE_SHAPES` in drawings.js).

## 14. A way out, and a modern, glamorous wedding (28 Dec 2026, night)

My note: add an exit button; the look was traditional and brownish, it should be modern glamour. So:

**Keluar.** In a round a small round button with a cross stands at the top in the middle, between the two scores ("Keluar"
to a screen reader); on the result, "Keluar" beside "Salin link" and the sound. Either goes back to the start screen, to
choose another guest or name, or to stop. A round left this way counts nothing: no score kept, no title, no picture.

**The look.** A wedding in a modern hall at night instead of a tent of brown and maroon:
- the page in black, champagne gold, blush and ivory instead of plum and yellow gold; the gold words of the round are
  champagne;
- a white marble floor and a blush runner up the aisle; ivory and blush drapes; champagne gold instead of gold and maroon;
- behind the couple a flower wall of blush and ivory roses round a great ring of champagne gold, on a white stage with blush
  velvet chairs, instead of the carved gebyok; the bride in a white gown and veil with a thin tiara, the groom in a black suit;
- the guests in evening wear: suits in black, navy and grey, gowns in satin colours (blush, champagne, sage, navy, wine,
  emerald), hijabs to match;
- at the entrance two tall stands of champagne gold with roses hanging from their bends, where the janur stood;
- the buffet in ivory satin with blush swags; the lights a soft champagne white with a little blush; the player's sleeve a
  black suit, or blush satin with lace.
The food, the kerupuk tin, the music and the jokes stay Indonesian.

**The hand** (the same night, on my call: a better palm and fingers). The plate is held as a waiter holds one: a flat palm
under its middle and the heel of the hand down to the wrist; four jointed fingers spread under it, their last joints bent up
so that the tips show under the front of the rim; the thumb over the rim at the front left, lying on the plate; nails on the
tips. The fingers and the thumb tilt with the plate. The other guest's hand is the same.

Then (my note: the fingers belong on the other side; the faces on one solid colour, no ring): the right hand holds the plate palm
up, its fingers pointing away under the far side of the plate, nails down, the thumb on the right over the rim. Every face -
the start screen, the round, the chat, the picture - stands on one soft blush colour with no ring round it: the mood shows
in the face alone. The picture's profile row has no ring either.

## 15. One guest at a time, and a leaderboard for everyone (29 Dec 2026, night)

My note: an avatar chooser with slider buttons, and a leaderboard. So:

**The slider.** One face at a time under "Pilih tamumu", between two large round arrows ("Tamu sebelumnya", "Tamu berikutnya" to a
screen reader). A swipe over the face or the arrow keys do the same, and after the last guest the first comes again. No word under
the face. The choice is kept and used as before.

**The leaderboard** ("Papan skor" to a screen reader, a cup on the screen). The cup stands in the corner of the start screen, and
beside the score on the result, there with the player's place of the day ("#{n}"). It opens a list of the 20 best with place, face,
name and score, "Hari ini" or "Sepanjang masa"; the player's own line is gold, and stands below the list when it is not among them.
At the foot: "Nama dan skormu tampil di sini." Nobody on it yet: "Masih kosong. Jadi yang pertama!" Not reachable:
"Papannya lagi nggak kebuka." "Tutup" is the cross. A player is there once a list, with the best score; on a tie the earlier one is ahead. A day
starts at midnight in Jakarta. A name with a rude word, a phone number or a link is shown as "Tamu".
The computer player is never on it. No rule and no score changed.

## 16. Nothing twice on a screen (30 Dec 2026)

My note: the start screen showed the guest's face twice, in the hint "Tahan: senyum" and in the slider. A screen shows a picture, a
control or a piece of information once. So:
- start: the hold hint is a finger that stays down in a green ring; the tap hint is one dish falling to an empty plate, as the
  pile stood there too, in 3D behind it. The line under the name repeated both hints and is gone, and so is the small line over
  the title, which said "kondangan" a second time.
- round: the other guest's name stands at the top only, its green dot by its face only; the picture of the next height at the top
  only, and by its tick once it is passed.
- result: the chat has its line only, without the name and without a second "main lagi".

## 17. Against a real person, or the bot at once (29 Dec 2026, night)

My note: play with a real user when one is available (waiting for the opponent) or with a bot at once; invite somebody by handle, and
from WhatsApp. This replaces what parts 9, 11 and 13 say about the other guest being shown as a person.

**The bot** is there at one tap on Main, without a server. It is called "Bot", has a robot's face, no town and no green dot. Its jokes
in the chat stay.

(Since the same night Main asks first, and the button with two heads is gone: part 19.)

**A person.** The button with two heads beside Main ("Main bareng orang") opens the ways to one: "Cari lawan" (somebody who waits as
well), "Ajak teman" (WhatsApp opens with a link to send: "Tumpuk lauk yuk, lawan aku!") and a friend's handle ("nama temanmu",
"Ajak"). Waiting says for whom: "Nyari lawan", "Nunggu temanmu buka link", "Nunggu @{name}", with a cross ("Batal") and "Lawan bot aja".
Both play the same dishes and the same camera; the other's plate grows beside the player's, a few seconds late, with a green dot while
they play now. The result says who won, or "Nunggu {name} selesai...", "Menang! {name} keluar duluan.",
"Sinyal putus, skor {name} nggak kebaca." No word is put in a person's mouth, so there is no chat.

**The handle** ("Kamu @", "Pakai nama ini") starts as the name the player has already; once taken it stays. Who has one can be invited
while the game is open: "@{name} ngajak main", "Terima" or "Tolak". An invitation lasts a minute.
"Nama itu udah dipakai. Pilih yang lain." / "Nama itu nggak bisa. Coba 3-15 huruf atau angka, minimal 1 huruf." / "Sip, kalo game ini kebuka, temanmu bisa ngajak." /
"Belum bisa bikin nama sekarang. Ajak lewat WhatsApp aja." / "@{name} belum ada. Ajak lewat WhatsApp aja." / "Itu kamu sendiri." / "@{name} belum bisa diajak sekarang." /
"@{name} lagi nggak bisa." / "Belum ada yang datang." / "Lagi penuh. Coba lagi nanti." / "Lagi nggak nyambung."

**A friend's link.** "{name} ngajak tanding!" ("Temanmu" without a name), or with a score to beat: "{name} dapet {score}. Lauknya sama, bisa ngalahin?"
If the friend waits, both play now; if they have played, against their score and plate; if neither, against the bot in the same
round. The icon beside Main lagi ("Tantang teman lewat WhatsApp") sends the round just played: "Aku dapet {score} poin. Lauknya sama, bisa ngalahin?"

## 18. The hints slide, and a dice for the name (29 Dec 2026, night)

My note: "auto slide carrousel", with a picture of the two hints, and "allow pick random username toggle".

**The hints** "Ketuk: ambil" and "Tahan: senyum" stand in one place, one at a time, and change every 3.5 s, with a dot for each
("Petunjuk 1", "Petunjuk 2" to a screen reader). A swipe or a tap on a dot moves them too. They stand still under a finger, and for who
asks for less motion they move by hand only. The guest never changes by itself.

**The dice** ("Nama acak" to a screen reader) stands in the name's box and in the handle's. Gold: a name by chance, as every new player
has. Off: their own, and the one they wrote before is back. Writing turns it off. A name by chance stays until the dice or the guest changes it.
For a handle the dice only fills the box; it is claimed with the tick or the first invitation. If a handle by chance is taken,
another is tried by itself. Once claimed it stays, and its dice is gone.

## 19. Against whom, and a race for the top (29 Dec 2026, night)

My note: Main must not start against the bot by itself, but show the choice, bot or cari lawan; those buttons need icons; and the button of
the leaderboard does not make anybody want to compete.

**Against whom.** Main, Main lagi and a tap on the bot's chat ask "Lawan siapa?": two large pictures, a robot ("Bot") and two people
("Cari lawan"), and under them "Ajak teman". Nothing starts before a pick. "Ajak teman" opens WhatsApp and the handles, with an arrow
back ("Kembali"). The button with two heads beside Main is gone. A friend's link and an accepted invitation start as before. Opened from disk,
where there is only the bot, Main starts at once. Every button there has a picture.

**The race.** The cup is a wide button now that tells how today stands, from the board only:
- start, above Main: "{name} · {score}" of the leader, and "Juara hari ini. Bisa ngalahin?" or, with a score today, "Kamu #{n} · {points} poin lagi ke #{next}";
- result, above Main lagi: "Kamu #{n} hari ini" and "{points} poin lagi nyalip {name}": what this round was short of the next one up;
- in the lead: "Kamu juara hari ini!" and "{name} ngejar, beda {points}" or "Belum ada yang ngejar"; nobody yet today: "Jadi yang pertama hari ini!";
- while the board is not there: the cup alone, which still opens it.
It reads once a minute at most and writes nothing. Who has no score today reads the answer that the network keeps for everyone.

## 20. Eight portraits to choose from (29 Dec 2026, night)

My note: "use this as avatars choice", with a sheet of eight portraits. They take the place of the thirteen drawn guests everywhere a guest has
a face: the slider, the round, the picture to send, the leaderboard, a friend's link and the other guest. The bot keeps its robot. In the slider,
to a screen reader: "Batik hitam", "Kebaya merah", "Kacamata", "Hijab", "Peci", "Sanggul", "Ikat kepala", "Rambut panjang".

**Moods.** A portrait has one expression. In a round it stays the same and the mood is drawn over it, as before: it grows with stars and a green glow
while the player smiles, and for a fright it tilts in a cold light with a drop of sweat. No second face.

**Guests from before** keep their names in the data, so older pages, the board and links already sent go on. Who had one that is gone gets
the one most like it: Bob the long hair, Navy, Sage and Turban the hijab, Jas the black batik.

The pictures are in guests/, about 100 KB for all eight, and come one by one: first the chosen one and its two neighbours. Until one is there, a plain
shape stands in its place.

## 21. A pencil and a dice for the name (29 Dec 2026, night)

My note: the dice was too small, and a tap for it opened the box to write in. So a name is plain text now, "yoga77" on the start screen and
"Kamu @yoga77" with the ways to a friend, with a pencil on its left ("Ganti nama" to a screen reader) and the dice on its right ("Nama acak"),
48 px each and the name between them. The box comes only after a tap on the pencil, in place of all three, and closes with Enter or a tap
anywhere else. Unchanged, everything stays as it was; emptied, the start screen gives a name by chance and a handle stays. The dice never opens the box.
A handle is claimed with "Pakai nama ini" under it, with Enter in its box, or with the first invitation; then pencil, dice and button are gone.

## 22. Thirteen more dishes, and a menu for each wedding (29 Dec 2026, late)
My note: even more Indonesian food. All of it is met at a wedding buffet or its stalls, from different regions: tempe mendoan
(Banyumas), lumpia (Semarang), siomay (Bandung), kambing guling, ikan bakar, klepon, onde-onde, gado-gado (Betawi), ketupat, udang,
kue lapis, pempek (Palembang) and es dawet (Java). With the eleven of part 12 that is 24. Left out because they look like one that is
there: soto (bakso), gudeg (rendang), emping (kerupuk), perkedel (onde-onde).

**A menu for each round.** With all 24 passing in one round, four of a kind would almost never come, and with it the dish titles.
So a round offers eleven, one of each row of `TUNING.menu`: kerupuk or tempe mendoan; nasi, always; sate or lumpia; bakso or siomay; rendang or kambing guling; ayam goreng or ikan bakar; telur balado, klepon or onde-onde; mie goreng, gado-gado or ketupat; pete or udang; martabak, kue lapis or pempek; es campur or es dawet. The dishes of a row stack and pay about the same (at most 2 px, 0.2 of weight and 1 point apart),
so no wedding is harder than the next; the scripted players score within 1% of before. Of the eleven, five or six are new ones on average.

**Titles.** Each new dish has its own, so there are 39. "Diet, Katanya" asks for the ten others of that round's menu. The title to go
for may ask for a dish: a new round against the bot is then drawn with that dish on its menu.

**Two phones, one of them with an old copy.** The menu follows from the seed, so both see the same dishes. An open page may still be
the version of before, which knows only the first eleven: `buffet` (1 then, 2 now) says which way to choose a menu a phone knows,
and a match uses the lower of the two (`find`, `invite` and `sync` pass it on, `b=` in a link). Whoever says nothing is 1. The
server tells an old copy of a new dish as the first of its row, and a dish that a copy does not know never stops its round. New
dishes are only added at the end of the table: a match names a dish by its place there.

**Drawn** flat (drawings.js) and in 3D (food3d.js). The thirteen models share one set of textures, and a dish that is not on the menu
is not drawn at all.

## 23. How many are online (29 Dec 2026, late)
My note: the total online with a green dot on "Cari lawan". So the card says "{n} online" with the green dot that a live opponent has in
the round, at its lower edge; its place is kept, so nothing jumps. After the tap the same line stands under the three dots of "Nyari lawan".
Never on both, and on no other screen.

**Online** is every phone or computer that had the game open and in sight in the last two and a half minutes, wherever in the game,
without this player (since part 24). So who is alone sees 0, with a grey dot. It is no promise that somebody is looking for an opponent. The
bot is not counted. A page that nobody touches for ten minutes outside a round stops counting.

**No number** (no server, too slow, or half of the day's share used up): the line is left out, and all else works as ever.

## 24. A result with few things, the lobby, and a question in the middle of a round (29 Dec 2026, late)
My note: the result is too crowded and has no icons, "Keluar" is back to the lobby, the number online leaves the player out, and who
plays the bot is asked to switch when a real person looks for an opponent. This replaces what parts 7, 9, 11, 14, 17 and 19 say of the result.

**The result** has the title, the score (a star beside it: "Skor terbaikmu!"), the plate and one short line on the other guest:
"Menang · {name} {score}", "Kalah · {name} {score}", "Seri · {name} {score}", "Nunggu {name}...", "Menang! {name} keluar" or "Sinyal putus".
Under it numbers beside pictures: a plate (dishes), a camera (times caught), a medal (titles, "{n}/{total}", "+1" for a new one). A tap on the
medal ("Gelar berikutnya") says which to go for. Then one gold button with words, "Main lagi", and a row (since part 32): "Tantang teman" with the share picture,
the cup with today's place on it ("#{n}"), sound ("Suara", with a cross when it is off) and the lobby.
Gone from it: the heading (a screen reader still says it), the joke under the title, the last portions, the height, how much was missing
to the best score, the race on the cup, and the bot's chat: it said the score again and asked for the same rematch.

**One way to share.** The WhatsApp button and "Kirim ke grup" did nearly the same. Now the picture, the text and the copied link all lead
to the same round against this score. The QR code on the picture still leads to the game.

**The lobby** is the start screen: a house ("Ke lobi"), in the round and on the result. There the sound is a picture in the corner, and the best score and
the titles stand beside a star and a medal.

**Somebody looks for an opponent.** Everybody else with the game open is asked: "{name} cari lawan", with a tick and a cross (how it looks: part 28). Yes: the round against the bot waits, and once both are found it is
dropped, nothing of it counts, and the match begins. Too late: "{name} udah dapet lawan", and the round goes on with a tap.
- Only the first to say yes plays. A cross is for this visit: that person is not asked about again.
- Never to who looks, never in a match against a person or while waiting for a friend.
- In a round it comes only while no camera is near, lies above the dishes and the plate; the round runs on.

## 25. Calmer questions, and the maker (30 Dec 2026)
My note: the question must not be spammy, a few seconds each, and the player can stop it for a while; and my name goes from the game.

- **Ten seconds** (seven until 29 Dec), then the question leaves by itself, everywhere. In a round it also leaves as soon as a camera comes, never comes
  while a thumb is down, and lies under the house, so the way out stays free.
- **A minute without any** after each question. The same person not again for ten minutes; after a cross not again in this visit.
- **The bell** on the question ("Stop ajakan 30 menit") stops all of them for half an hour. In the lobby the same bell ("Ajakan main", top left, struck
  through while they are stopped) brings them back, or stops them. The phone remembers it.
- **A friend's invitation** by handle keeps to the ten seconds and to the bell, not to the minute: the friend waits only a minute. No answer is
  not a no: the friend may ask again. While the bell is off the friend sees that nobody came.

**The maker** is "admuiux.com" on the result and on the picture, with a link to the site.

## 26. A chat in the lobby (30 Dec 2026)
My note: a live chat where every real player can write and accept challenges. It stands apart from the rest, so it can go again without the rest.

**The way in** is one round button beside Main ("Obrolan"), with a dot when somebody has written since. It opens a screen of its own; the house goes back.
At the top a gold button puts up a challenge ("Ajak tanding"), then the box ("Tulis pesan", "Kirim"), then the messages, newest first, so no keyboard covers
them. At the bottom: "Semua orang bisa baca nama dan pesanmu. Hilang dalam 1 jam." Empty: "Masih sepi. Sapa duluan!"

**A challenge** is a line in the chat, "{name}" "ngajak tanding!", with a tick ("Terima {name}"). One tap, and once both are there the match begins, with
the same dishes for both. It stands for three minutes while its writer has the chat open, one for each player, and can be taken back ("Batal"). Only the
first to accept plays; else "Udah nggak ada. Coba yang lain."

**Strangers read along**, so: text only, 80 letters, a pause of 3 seconds and 5 messages a minute for each player. No links, phone numbers (also in words)
or accounts: "Tanpa link, nomor, atau akun, ya." No bad words and no online gambling: "Kata itu nggak bisa dikirim." Too fast, or the same again:
"Pelan-pelan, tunggu sebentar." The last 40 messages, for an hour. An eye struck through hides a sender on this phone ("Sembunyikan {name}"); the eye at
the top brings all back ("Tampilkan yang disembunyikan"). A list of words does not catch everything.

**No bot and nobody made up** writes there. **When the day's share is used up:** "Obrolannya istirahat dulu. Coba lagi besok." Matches go on.
**The switch:** `chat.json`, `"isOpen": false`, pushed: about a minute later the button is gone.

## 27. Your own photo as the guest (30 Dec 2026)
My note: the player can use a photo of their own, and change it. One small camera on the edge of the face in the lobby ("Pakai fotomu"): the phone offers the
gallery or the camera. The middle of the photo is cut out as a square and takes the place of the guest: in the lobby, in the round, in the player's own
line on the leaderboard and on the picture they send. The camera again changes it. An arrow or a swipe goes back to the drawn guest and deletes the photo.

**It stays on the phone.** Nobody could check photos of strangers, so the leaderboard, the chat and the other player go on seeing the drawn guest. The game says
so once it is chosen: "Foto disimpan di HP ini aja, tapi ikut di gambar yang kamu kirim." To a screen reader the face is then "Fotomu". A photo that cannot be read:
"Foto itu nggak bisa dibuka. Coba yang lain.", and the face stays as it was. A phone that keeps nothing: "HP-mu nggak bisa nyimpen fotonya. Cuma buat sekarang."

## 28. A challenge nobody misses (29 Dec 2026)
My note: the thin line at the top is not noticeable enough, people will just not see it.

**Between rounds**, in the lobby and on the result, a challenge is a large card in the middle over a dimmed screen: the other's guest, the name large,
"cari lawan" or, from a friend, "nantang kamu!". One big gold tick that beats, with the time left as a green ring around it. The cross and the bell
stay small, in the corners. It jumps in from below with a call of its own and a buzz, where the phone can. Less motion asked for: it is simply there.
- It waits while a name is typed, the camera or gallery is open, the chat is open, or a thumb is down or has just tapped. It then comes if it still holds.
- For its first .9 seconds it takes no tap. A tap beside it does nothing.
- The bell of the lobby and the crosses beneath are away while it is up: nothing twice.

**In a round** against the bot it stays the small line under the house. Left without an answer, the card comes after the round, if they still look.

## 29. A picture that invites (29 Dec 2026)
My note on the picture to send: "Too crowded, not so much inviting".

One thing to look at: the whole pile on its plate, alone in warm, bright light, with nothing written over it. The taller the pile, the steeper it is seen
from above, so that all of it is there and its top is still large. No party, no hand, no lamp. Around it only:
- above: the face and the name, and one headline: how high it came ("Setinggi Patung GWK"), or the title when it reached no height;
- below: "Bisa ngalahin" and large "{score} poin?" (with fewer than 2 dishes "Kamu pasti bisa" "lebih tinggi!"), the address and the QR code.

Gone: REC, the red lamp, BRUKK!, the second headline, the number of dishes, the maker's line (the address has the name) and "SCAN & MAIN". The title and the
dishes are in the message that goes with it. The picture is the same in 3D and flat.

## 30. Main answers at once (1 Jan 2027)
The 3D world is built behind the first screen, a little at a time, so the screen never stands still for long. Who taps "Main" before it is there sees
"Sebentar..." on that same button, for two seconds at most; then the round begins, drawn flat when 3D is still not ready. Nothing is built during a round, and
the drawing never changes from flat to 3D in the middle of one: the next round is the one in 3D. Against a person the round waits for nothing.
A friend's finished score, by link, is like the bot: two seconds at most.

## 31. The friend's round, once more (1 Jan 2027)
Sending a round to a friend is there since part 24. Three things were missing. No new button, picture or line on any screen.

**Not beaten yet: the same round again.** Who opened a friend's link and did not beat the score gets the friend back at "Main lagi": the face and
"{name} dapet {score}. Lauknya sama, bisa ngalahin?", with the same dishes, the same camera and the friend's plate from the start. One tap on Main
plays. The cross, or the house, ends it, and the next "Main lagi" asks "Lawan siapa?" as always. After a win it asks that at once.
Why: scripted beginners win 42 of 100 rounds against each other at the first try and 71 within three. One try sends most of them away beaten.
As often as they like, and each round counts for the board as any other: scripted players gain nothing from playing one round again. People who learn
a round by heart are not measured.

**The message says what the link does.** "{score} poin, dapet gelar "{title}". Lauknya sama, bisa ngalahin?" when the link opens this very round;
"Ada yang bisa lebih?" stays for a link to the game alone. Who beats a friend sends back "{score} lawan {theirs}. Menang! Bales ya 😎", and that link
opens the same round against the new score.

**Counted**, a number for the day and nothing about anybody: `ask` (WhatsApp opened from "Ajak teman") beside `send` (`copy` is gone,
part 32); `friend` (a round begun from a link) and `friendDone` (that round played to its end). A second try is not counted. One link in a
group may be opened by many, so `friend` can be larger than what was sent.

## 32. A send button that says it (1 Jan 2027)
On 1 Jan 55 rounds were played and the share button was tapped 0 times. It was one of five small icons and did not say that a friend gets the
same dishes. That this is the cause is a guess, not proven.
- Under "Main lagi" the share picture now has words: "Tantang teman", a dark pill that fills the row. Narrower than 350px only "Tantang" is seen.
  "Main lagi" stays the one gold button.
- "Salin link" is gone, and its number `copy`: one thing fewer in the row. This replaces what part 24 says of the row and the first form of part 31 of `copy`.
- The link is copied where the browser has no share menu, in the same tap on "Tantang teman": "Link disalin." under the row, and on the cover
  "Link udah disalin. Screenshot dulu gambarnya, ya!". If copying fails, the link stands there to copy by hand. With a share menu nothing is copied.
