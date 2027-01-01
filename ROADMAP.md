# Roadmap: Piring Kondangan

Pile food as high as you can on one plate at a wedding buffet, and look calm every time the wedding camera passes.
One thumb, about a minute a round, in the phone's browser, no install and no account.

Launch: Thu 31 Dec 2026, 12:00 WIB. Latest: Sat 2 Jan 2027.
Written 24 Dec 2026, replanned the same day. Progress is written in at the end of each day, also when it is bad.

## Why this game
Four ideas were compared on six points: talked about, fun, culture, original, can be built in time, can grow.
- Chosen: aiming clearly beats random tapping (1,627 against 444 points in simulated rounds), every plate looks
  different, and regional menus give it room to grow.
- Dropped for now: taking in the laundry before the rain (runner-up), finding your sandals, the family photo.
- Not proven yet: that people find the camera moment funny. Nobody but scripts has played the sketch.
- Weakest point: time. One week from sketch to release.

## The first version
It has one whole round that is fun to play, a result picture that can be sent to friends, and a link with its own
picture. There are 24 Indonesian dishes, from kerupuk, rice, satay and rendang to siomay, pempek, ketupat and es dawet;
each round offers eleven of them. It passes both release checks. Everything else comes after.

## Parts to the release
Ticked when it is made and tried. Tried so far means scripted players on emulated phones; real people are a part of their own.
- [x] One whole round: start, stack, score, play again
- [x] The plate shows it is tipping before it spills
- [x] The wedding camera, and the last portion that tempts you just before it
- [x] A first round that teaches itself, with no text page
- [x] Taps that are not lost: slow taps, a tap while loading, the pause when the player leaves
- [x] Final drawings: eleven dishes, plate, table, camera and the bridal couple
- [x] Final words, the titles and the height lines
- [x] The result picture, with a title, the game's address and who made it
- [x] Sending the result to a group, also where files cannot be shared
- [x] Its own address, piring.admuiux.com, and the picture of the link
- [x] The anonymous count of visits and rounds
- [x] The film and the picture for the launch post (made again on Tue 29 Dec from a recording of the 3D version of 28 Dec: nine seconds, no spill and no result screen in it)
- [ ] A real person plays to the result on their own phone and sends it (I played a round on my own phone on Tue 29 Dec; open until someone who did not make the game does; wanted, does not hold the release)
- [x] The last look at a round: every dish known at a glance, the height lines readable, the first-round hints in order (done again on Mon 28 Dec on the new hall; kerupuk seen from behind no longer reads as plain rice)
- [x] The last look at the result picture on small screens (done again on Mon 28 Dec on a copy of 81595ef, the version that is live: 26 titles, the QR code read in all of them)
- [x] A slow phone still plays: the 3D round steps down to the flat drawing by itself (live since Mon 28 Dec in 81595ef; tried in a browser without a graphics chip, not on a real phone)
- [x] The release version named and up (e9aa0f3, on Wed 30 Dec: 289 of 290 unit tests passed, and the one that failed, an offer to play in the middle of a round, passed 36 of 36 when it was run again; the 39 public files are the same as in the commit)
- [x] A leaderboard everyone shares, and a round against a real person or the bot (made on Tue 29 Dec; unit tests only, never tried between two real phones)
- [x] The launch: live and told (Thu 31 Dec, 12:01 WIB, on Threads)

The list has 19 parts. It dropped to 18 on Tue 29 Dec, when the rehearsal of both release checks and the full playtest on the
release version were taken out: they play whole rounds in a browser, and those checks run only when I ask for them. With the
leaderboard and the real opponent, in that evening, it is 19 again. On Wed 30 Dec, in the evening, 17 of the 19 were done;
on Thu 31 Dec, 18 of the 19 are done; left is a player who did not make the game.

## Where it stands (Fri 1 Jan, 16:00 WIB)
The game is out: live, and told on Threads at 12:01 WIB. The release was tested as e9aa0f3. On Thu 31 Dec, in the morning,
one change went on top (ceba6ca): the result, the challenge, the copied link, the picture and the QR code say
gaming.men/piring, and a friend's challenge goes on into the game by itself. That was checked by running the page's own
script on challenge links, not on a phone.
- The version that goes up on Sat 2 Jan passed all 331 unit tests on Fri 1 Jan.
- Not tried on the release version: sending a result, the result after the page is loaded again, a very short screen
  (360x560), and two real phones playing against each other.
- The lobby chat is guarded by a list of words and nobody watches it. It can be switched off by itself.
- The counter for Thu 31 Dec, the whole day: opened 20 times, 15 rounds played to the end, 7 new players, "send" tapped twice.
- The counter for Fri 1 Jan, 00:00 to 15:44 WIB: opened 32 times, 70 rounds played to the end, 28 new players, "send" tapped
  not once. We do not know who they are or where they came from: browsers driven by a script are not counted unless they hide
  it, so these are probably people, and that is not proven.
- What it says: of the 85 rounds in the two days, "send" was tapped after two. Nearly every opening of Fri 1 Jan led to a new
  player's round, so the start screen is not where people are lost; passing it on is. Of the 15 scores on the board of Fri
  1 Jan, 9 are below 450, which is what the bot aims at in a first round, so most beginners probably lose to it. Copied links
  and challenges are not counted yet, so some passing on may be missed.
- The leaderboard saves again: two scores of Thu 31 Dec stand on it, 2,007 and 1,696. From Tue 29 Dec, 22:50 WIB, until about
  13:00 WIB on the release day it had saved none, and the unit tests did not see it because they use a stand-in for the storage.
- It opens in 1.3 seconds and 0.4 MB, without errors, measured on a computer that plays a slow phone. The limit is 45 frames a
  second. The flat drawing makes 56 with a graphics chip and 20 to 30 without one, so it does not pass there. The 3D round, with a
  graphics chip, made 55 to 57 in one run and 29 to 56 in the next. No real phone was measured.
- On the same emulated phone the start screen freezes for about ten seconds while the 3D is built, and a tap on Play waits for it.
  The version of Sat 2 Jan brings the longest freeze down to between 3.1 and 3.8 seconds there; the goal is under 3.

The steps:
- Step 1, the round is fun: judged now, and not answered. The limit was five new players since the post of 28 Dec, and there
  were two. One more came on Wed 30 Dec. It does not hold the release.
- Step 2, drawings and words: finished.
- Step 3, send to a friend: built. Left: someone else sending a result from their own phone.
- Step 4, playtest and fix: closed smaller than planned. All six release checks passed on 27 Dec on 98198c7, before the round
  became 3D. They were not repeated in full on the release version; what is missing is in the list above.
- Step 5, launch: done on Thu 31 Dec, live and told at 12:01 WIB.

## The first update (Fri 1 - Tue 5 Jan)
Order changed on Fri 1 Jan, after the first night of numbers: passing it on and a bot that a beginner can beat come first,
because that is where the numbers are weak. Each change is its own commit and goes up only after it is tested; one that fails is
taken out alone. A game broken for a real player goes before all of it.
- [ ] Sat 2 Jan: the start screen freezes far shorter; who taps Play before the 3D is ready plays the round in the flat drawing
- [ ] Sat 2 Jan: the bot of a first round aims at 225 points instead of 450, and in a third round it follows the lower of the
  two scores so far
- [ ] Sat 2 Jan: who loses to a friend is offered the same round again and can send it back, the button on the result says
  "Tantang teman", and challenges sent and taken are counted
- [ ] Mon 4 Jan: the rest of the freeze at the start, hands that cost less to draw in 3D, and a plate that stands out from the
  table
- [ ] Tue 5 Jan: smooth on phones without a graphics chip (sharpness steps down by itself)

A new start screen waits, because the numbers do not point at it.

The party with six stalls starts on Fri 8 Jan at the earliest. Its condition, ten new players by Thu 7 Jan, is met by the counter
on Fri 1 Jan. It is looked at once more on Thu 7 Jan: if still nobody sends the game on, that is worked on before the party.

## Steps
| Step | Dates | Done means |
|---|---|---|
| 1. The round is fun | Thu 24 - Tue 29 Dec | Own project, rules apart from drawing, rules tested. Start, round, score, play again at 360x740. No dish seems to float. The plate shows it is tipping before it spills. The camera can catch a watchful player (in the sketch, anyone reacting within 0.92 s is never caught). A good player's round ends by toppling in at most half of the rounds (76% in the sketch). From the camera's second visit on, a golden "last portion" worth three times the points arrives just before the flash, so holding still or taking it is a real choice. As soon as a whole round works, the game is on its public address, unannounced. Slow taps pick up a dish. The first round teaches itself with no text page. |
| 2. Drawings and words final | Thu 24 - Sun 27 Dec | Final dishes, plate, table and camera in, each dish known at a glance. Every word on screen final. Every tap answers. The height lines on the wall show how high the pile is. |
| 3. Send to a friend | Fri 25 - Sat 26 Dec | The result is a picture with a title and the game's address in it, sent from the phone's share menu. The link shows its own picture. If sending the picture fails, the text is sent. |
| 4. Playtest and fix | Tue 29 - Wed 30 Dec | On the public address: both release checks pass (no freeze over 0.5 s in a round, every tap changes something, the link picture opens), whole rounds played with single taps, 45 fps or more with the processor slowed 4x, no open fault that stops a round. Film and launch post ready with the real link. No new content after Mon 28 Dec (one exception, on my call: the framing of the result picture, in by Tue 29 Dec, 16:30 WIB, or it waits until after the release). The release version is up by Wed 30 Dec, 16:30 WIB, and named that evening after the 20:30 WIB tests. Changed on Tue 29 Dec: the browser checks are not repeated on the release version, see the log. |
| 5. Launch | Thu 31 Dec, 12:00 WIB | Live and told. |

## Day by day
| Day | Build | Design and drawings | Test and tell |
|---|---|---|---|
| Fri 25 Dec | Two thumbs, the height lines, the final address piring.admuiux.com, the first round teaches itself | Check every word in the running game | Play the day's version: is it clear when to hold, is the last portion fair, does following the hint save a leaning plate |
| Sat 26 Dec | Faults found by the first real players | | The live version passed the scripted playtest again. No real players yet |
| Sun 27 Dec | Kept free for what real players run into | The result picture on small screens: checked, nothing to mend | Every dish known at a glance, the height lines and the first-round hints: checked, nothing to mend. Two game makers asked to try it |
| Mon 28 Dec | The slow-phone step-down to the flat drawing, and faults only. No new content after this day | | 19:00 look for ten people to try it |
| Tue 29 Dec | Faults only, from the frame rate, the testers or the checks; nothing found means nothing changed | Nothing planned; the result picture and the dishes were done on Mon 28 Dec | The 3D version on a local copy: frame rate, opening time, short screens, whole rounds and the result picture. Play on the public address. Is one round fun, yes or no, from real players |
| Wed 30 Dec | The three leaderboard repairs and the count of players who come back, in together by 16:30 WIB, only if their tests pass. Nothing else, unless a real person finds the game broken | Nothing, the film is done | Read what testers say |
| Thu 31 Dec | Fix only what stops a round | | 12:00 release; in the evening ask for screenshots |

## Moved to after the release
The same daily round for everyone, the second menu, and the pause when the phone is turned sideways. A try on more real phones,
Android and iPhone, is still wanted but does not hold the release. Challenging a friend to the same round was on this list too;
it came in on Tue 29 Dec.

## Cut first when it slips, in this order
1. The height lines, if they are not in yet.
2. The count of visits and rounds.

Never cut: slow taps, the pause when the player leaves, a first round that explains itself, both release checks.
On Tue 29 Dec the release checks were cut all the same: they are browser checks, and those run only when I ask.
The date moves last, and never past Sat 2 Jan.
Not in the first version: accounts. A leaderboard with a small server function was on this list until Tue 29 Dec, when I asked for it.

## Launch days
From how three Indonesian browser games spread. They are the ones that worked, so this is a hint, not proof.
1. 28 Dec, 19:00 WIB: look for ten people to try it before the release.
2. 30 Dec: open the link from inside Threads, WhatsApp and Instagram on a phone, if a phone is at hand.
3. 31 Dec, 12:00 WIB: one post with a video or picture, one line on how it feels. The link goes in the first reply under the
   post, not in the post itself.
4. That evening: ask for screenshots, name players' titles. Numbers only when they are real.
5. By Mon 4 Jan: a short press text, facts and real numbers only.

## After launch
For 1 to 5 Jan the list under "The first update" replaces the rows of this table.

First what brings one player to the next, then the big new thing. All of it only when the game is out; a fault that a real
player finds goes before everything here. If the release slips, these days slip with it.

| Day | What | Done means |
|---|---|---|
| Fri 1 Jan | Count the rounds that end in the flat drawing | The first number from real phones on whether 3D is too heavy for them |
| Sun 3 Jan | A calmer start screen: icons for the sound and the name, faces without labels | Five short texts are left on a phone, and a page that loses its signal says so |
| Sun 3 Jan | One small update, only if somebody new has played | The hint "Tahan: senyum" when the camera catches you, and a next title that keeps its promise |
| Mon 4 Jan | Count the challenges: sent, opened, played to the end | The three numbers come in, so that on Tue 12 Jan we can see whether one player brings the next |

### The party you walk through
Moved on Thu 31 Dec: it starts on Fri 8 Jan at the earliest, so every date in this part is a week later, at least.

On my call (28 Dec): the game felt small beside other 3D games, so the next big step is the whole wedding party. Walk between
the stalls, pile food from each, and find a chair before it spills. The plate is only safe once you sit, so the question is
always the same: sit now, or one more stall? Still one thumb: slide to walk, let go to stop and smile, tap to take a dish.
The dishes, the pile, the camera, the titles and the result picture are used again.

Made smaller on Tue 29 Dec: twelve parts by 14 Jan were more than the days hold. The dates stay, the content is cut: one
invitation, the kampung. The party stands beside the game and does not replace it on a date.

By Thu 7 Jan, to try at https://piring.admuiux.com/party/, a folder of its own. Not linked, hidden from search engines, not up yet.
| Day | Part | Done means |
|---|---|---|
| Fri 1 Jan | 1. The ground plan, a guest who walks, the view that follows, a crowd that stands still | The guest walks round with one thumb and does not pass through tables or stalls; the page shows its own frames a second, and takes guests away by itself under 45 |
| Sat 2 Jan | 2. The plate sways with walking, braking and turning | With a high pile a jerk of the thumb can spill it, letting go does not; the rules tested apart from the drawing |
| Wed 6 Jan | 3. All six stalls, five dishes at each | Walk in, tap dishes, slide to leave |
| Thu 7 Jan | 5. Free chairs | Sitting ends the round, keeps the score and shows the result picture |

By Thu 14 Jan, open to players through a small button, "Coba versi pesta", on the start screen of the game:
| Part | Done means |
|---|---|
| 4. The cameraman comes to the player, his light on the floor | Standing still in the light is a smile; walking on costs a heart |
| 6. A first round that teaches itself | The hints come in order and go once done |
| 7. "Rendang tinggal 1" | The golden rendang comes once a round and is a real choice against sitting down |
| 8. The waiter | He takes the plate of who stands still too long |

The party takes the place of the game only when at least 30 people have played it, as many finish a round as in the game now,
half of the rounds or more run above 45 frames a second, and people sit down without asking how. Until then it stays beside it.

After part 1: it starts with the fewest guests until a real phone has shown a number, and part 2 goes on without waiting for
that. If a phone shows under 30 with the fewest guests, the guest walks along a path by himself and the thumb only sets the
speed and the side. Nothing is called smooth before there is a number.

Cut first when it slips, in this order: the golden rendang, then two of the six stalls of 7 Jan. Never cut: the chairs, the
frame rate shown on the page, the first round that teaches itself, a fault that a player found.
Dropped: the rival who walks the same party (he stays in the game now) and the running children.

### Later, one step at a time
- 21 Jan: three small tasks at the party and the aunt who asks "Kapan nyusul?". The same daily round for everyone when the
  numbers say that people do not come back.
- 28 Jan: a second invitation, the garden.
- 4 Feb: the hall or the iftar table, not both.
- The Padang menu: when players ask for it. Thirteen dishes from different regions are in since Tue 29 Dec. The Lebaran table is decided after 21 Jan.

Playing two at a time came in on Tue 29 Dec, on my call, with a small server. More than two at once is not promised.

Each menu changes how food stacks, not only how it looks, and regional dishes are checked first.

### When to stop
- Thu 7 Jan: fewer than 10 new players and nobody has written a word: the party does not start, and the work goes to being found.
- Thu 21 Jan: fewer than 50 new players in all: no more updates. The game stays up.
- Two weeks in which nothing moves: stop, and say why.

## Rules that hold all the way
- The guest is the joke: never the couple, a custom, a religion, a body, or what is in someone's envelope.
- No clients, vendors or budgets: that is another game.
- Every number shown to people comes from a real round.

## Log
- Thu 24 Dec: game chosen from four ideas, on evidence from what people share, a search for rival games and two playable
  sketches. Dropped: a parking game (about six exist already) and the three ideas above.
- Thu 24 Dec, replanned: release moved from 12 Jan to 31 Dec, as three weeks was too long to wait for a first game.
  Content was cut to fit (see "Moved to after the release"), not the release checks.
- Thu 24 Dec, round rules set: last portion, gentler tipping at the start. The rules give the same round for the same
  seed, but the game starts every round with a new one, so the order of dishes is random and not the same for everyone.
  The same daily round for everyone comes after the release. Tested only by scripted players, not by people yet.
- Thu 24 Dec, first full version: a whole round with the last portion, the camera ring, six dishes, the spill warning, the
  titles, the best score and sending the result as text. The scripted players score what the design says. Not public yet,
  not tried by people yet. The result picture and the final drawings are still to come.
- Thu 24 Dec, evening: the game is on its public address, unannounced, a day ahead of the plan. A scripted playtest found
  that the result screen can close by itself while the thumb is still tapping; that is the next fix. Not tried by people
  yet.
- Thu 24 Dec, night: the final drawings are in, and the final words except the titles for what is on the plate. The round
  pauses when the player leaves the page, and the result stays while the thumb is still tapping or holding. A slow tap,
  up to 0.45 s, now takes a dish while no camera is near; before, the limit was 0.22 s and the game did not say so. The plan
  was made smaller to keep the date: see what moved to after the release. Not tried by people yet.
  Early in a round the last portion now comes sooner, so who obeys "Ambil dulu!" has time to take it and hold again.
- Thu 24 Dec, later that night: the final titles and the final message are in, a day ahead of the plan. Not tried by people yet.
- Fri 25 Dec, early morning: the plan is made again, as the titles and the result picture came in a day or more early. The time
  won is not filled with new content. The first round that teaches itself moves from Saturday to Friday, and the free time
  from Saturday on is for what real players run into, because so far only scripts have played.
- Fri 25 Dec, first-round hints: the hint under "Awas miring!" says when to tap instead of naming a side of the plate, and comes at
  every lean. Late in a round "Ambil dulu!" became "Berani?", and words no longer lie over each other. The rules did not change.
  Scripted players on an emulated phone who obeyed the hint got the plate back under the warning in 16 of 20 rounds with 1 spill,
  and in a second set, after a fault in the scripted player was mended, in 17 of 20 with none (see NOTES.md). Those who tapped at
  the arrow instead got it back in 1 of 20 and 0 of 20, and spilled in 9 and 10. Not tried by people yet.
- Fri 25 Dec, a file that does not arrive: when one script failed to download, "Main" could be dead, the result could stay away or
  "Kirim ke grup" could do nothing, all without a word. Now the page loads once more by itself, and if the file is still missing it says
  so, with a button to try again. Without the counter, the result picture or the styles the game goes on as before. Checked by losing
  each file in turn on an emulated phone, not by people yet. Not checked: a file that hangs for long without failing, and the
  browsers inside Threads and WhatsApp.
- Fri 25 Dec, evening: a tap on "Main" while the game is still loading on a slow connection is kept, and the round starts by
  itself when it is ready. The result picture says who made the game. From here to the release only proven faults are mended;
  the days left are for real players.
- Fri 25 Dec, evening: the count of visits and rounds is in, but its server dropped 3 of 11 requests when we read it at 21:30
  WIB. A player's count is sent once, so the numbers may be too low: read them as "at least". The game itself does not wait
  for the counter.
- Sat 26 Dec, evening: the bridal couple now sits on the pelaminan behind the buffet; the rules and scores did not change. The
  scripted playtest passed twice and found no fault, so nothing else was changed. The counter shows visits today but no new
  player; its numbers are "at least" numbers. Step 1 moved to Tue 29 Dec for want of real players; the release date did not move.
- Sun 27 Dec, morning: the look at the dishes, the height lines and the first-round hints was moved from Monday to Sunday, so that
  faults would show before the testers come; it found none. Not tried by people yet; the release date did not move.
- Sun 27 Dec, evening: the release checks had last run in full on the version before the bridal couple, so the rehearsal moved
  from Tuesday to Sunday; it found no fault. From now on the full check runs on a local copy, and only the short part on the
  public address, because many scripted visits may make the host put up a check page for visitors (suspected, not proven).
  Nobody has told us yet that they played; the release date did not move.
- Sun 27 Dec, night: the result picture was checked at about 21:40 WIB on the public address, on the live version (98198c7), two
  days early: 7 sample rounds with 5 different titles, the result screen at 360x740 and 320x568. Nothing was cut off, all 7
  pictures to send were whole, and the maker's name could still be read at 240 px wide, so nothing needed mending. It was an
  emulated Chrome, not a real phone or real WhatsApp. Still nobody has told us they played; the release date did not move.
- Sun 27 Dec, late: I asked for the game to be more 3D and realistic, more addictive, and more Indonesian to hook Indonesian
  players. This comes before "no new content after Mon 28 Dec", as it is my own call. The round is drawn in 3D (three.js): modelled
  dishes, the buffet with chafing dishes and a kerupuk tin, the tent with guests, pelaminan, organ tunggal and janur kuning, the
  kampung with its power poles above the roof, a videographer on foot and later a drone. A dangdut koplo beat and a sound for
  everything, Pas! in a row, and the 21 titles kept with the next one to go for (GDD.md part 7). The rules and the scores did
  not change; without WebGL the round is the flat one. All tests and the seven browser checks passed, on an emulated phone with a
  laptop's GPU (57 fps). Not on a real phone, and still not played by people.
- Sun 27 Dec, later: on my call, a cuter young guest to choose (cowok, cewek or hijab) and a new result picture: an invitation
  with a 3D photo of the player's own pile and their guest as a sticker (GDD.md part 8). The rules did not change. All tests and
  the seven browser checks passed on an emulated phone. Not on a real phone, and still not played by people.
- Sun 27 Dec, night: on my call, a rival with an Indonesian name who fills a plate beside the player at the same buffet,
  on the same rules, about as good as the player, and a ladder of heights without end: Monas, Eiffel, Everest, the moon and
  on (GDD.md part 9). The rules did not change. Scripted players and emulated phones only.
- Sun 27 Dec, late night: on my call, the space bar plays on a computer, the song is a fuller dangdut (verse, reff in
  koplo, guitar and suling), and the food is made to look good to eat, with the result's photo close on the top of the pile
  (GDD.md part 10). The share picture and the avatar get a closer look by Wed 30 Dec.
- Mon 28 Dec: on my call, grown up (night colours, Plus Jakarta Sans, young-adult guests, jokes with a crush and an ex), a
  name filled in and changeable, the rival online with a chat after the round, heights at the edge, a QR code on the
  share picture and on a computer's start screen (GDD.md part 11).
- Mon 28 Dec, later: on my call, Indonesian food only (zuppa out; ayam goreng, telur balado, mie goreng, pete, martabak,
  es campur in), a ladder of 34 heights with growing gaps that goes on for ever and names the next one under the score,
  13 guests in a scrolling grid, a plate for one dish, the play kept in its column on a wide screen, no arrow, and Main and
  Main lagi that beat (GDD.md part 12).
- Mon 28 Dec, evening: on my call, the player's score and hearts on the right, the other guest on the left, a heart that
  breaks, the face right of the middle and larger while smiling, shining faces, pictures by the height ticks, and the picture to
  send as a food photo (GDD.md part 13). From now on only `npm test` before a commit; the browser checks when I ask.
- Mon 28 Dec, night: on my call, six face shapes, a Keluar button (in the round and on the result), and a modern,
  glamorous hall instead of the brown tent: black, champagne gold, blush and ivory (GDD.md part 14).
- Mon 28 Dec, morning: the first release check of the 3D version failed its first point, but the check opens a browser without
  a graphics chip, so its 2 frames a second say nothing about a phone with one. In real Chrome with a laptop's graphics chip
  and the processor slowed 4 times it ran at 25 frames a second while the computer was busy with another check; it has to be
  measured again on a quiet computer. A real fault did show: without a graphics chip the round stays at 1.3 frames a second at
  full sharpness, as frames over 250 ms are left out of the measuring and there is no step to the flat drawing. Four parts that
  were ticked on the flat version are open again. Still nobody has told us they played; the release date did not move.
- Mon 28 Dec, afternoon: the post that looks for ten testers did not go out at noon and moves to 19:00 WIB. Two thumbs were
  played again on a copy of 3bd2de4: the game is right, the fault seen in the morning was in the scripted player. On the
  result picture the title covers the plate and the bottom of the pile, so its framing is looked at once more before the
  release. The browser checks in tests/ run only when I ask, so whole rounds, taps and sending are not checked on this
  version yet. Nobody has told us they played; the release date did not move.
- Mon 28 Dec, late afternoon: the eleven dishes were looked at as they pass in the 3D round, at 360x740 and 320x568,
  with a scripted player. Ten are known at once. Kerupuk could turn all the way round, and from behind its pink cracker
  was only an edge, so it read as rice; it now turns only as far as its face shows. Standing the cracker up was tried
  and dropped, as it went through the dishes above it on a pile. Nobody has told us they played; the release date did
  not move.
- Mon 28 Dec, evening: the freeze when the cameraman comes on is mended and live. The post for testers is out, with no answer
  seen yet. The counter shows one new browser that began a round at 20:47 WIB, and no round finished after that; we do not
  know who it was. The 57 rounds counted earlier in the day came before the post, from browsers that had played before, so
  they are left out when we judge on Tuesday whether one round is fun. The release date did not move.
- Tue 29 Dec, noon: the frame rate passed in the night, just over the bar, so the shadows stay and nothing is changed for speed.
  The post for testers brought nobody we know of, so two people are asked by name today. The plan after the launch is new:
  a party to walk through, in twelve parts, first to try by 7 Jan and complete by 14 Jan; the daily round, the friend
  challenge and the Padang menu move behind it. The release date did not move.
- Tue 29 Dec, afternoon: decided, a day early, to release 9c48e45 on Thu 31 Dec, 12:00 WIB. Dropped: the rehearsal of both
  release checks and the full playtest on the release version, as they play whole rounds in a browser and those checks run
  only when I ask. The weak point is the very short screen, and phones other than mine. If a player finds the game broken,
  it is mended the same day. The release date did not move.
- Tue 29 Dec, later: the plan for the party no longer rests on measurements in a browser, as those checks are not run any
  more; the page shows its frame rate itself. The weak point: there may be no number from a real phone at all, so nothing
  will be called smooth. The release did not change.
- Tue 29 Dec, evening: the plan after the launch is smaller and in another order. Challenging a friend moves forward to 4 and
  5 Jan, as it is the one thing in the game that lets a player bring the next one. The party keeps its dates, 7 and 14 Jan, but
  with one invitation, and it stands beside the game until enough people have played it. The weak point: 30 players may not
  come, and most of the limits are guesses until there are numbers of our own. The release date did not move.
- Tue 29 Dec, night: the first party to try gets all six stalls instead of four, and until the cameraman is in, the plate
  sways twice as much. In a count with scripted players, four stalls without him left nothing to choose: who took everything
  and then sat down did best every time. The weak point: scripted players are not people, and nobody has seen that sway yet.
- Tue 29 Dec, late: on my call, and over the freeze at 9c48e45, two things go in before the release: the guest is chosen in a slider, one
  face at a time, and there is a leaderboard everyone shares, today and all time (GDD.md part 15). The rules did not change. Unit
  tests only: not looked at in a browser or on a real phone. The weak point: the free store takes about 1,800 better scores a month,
  after which the board stands still while the game goes on. The release date did not move.
- Tue 29 Dec, night: on my call, a real person can be the other guest: somebody who waits as well, a friend by handle, or a
  friend who opens a link from WhatsApp; both get the same dishes. The bot is now shown as a bot. Is one round fun? Not
  answered: two new browsers since the post for testers, and nobody who said they played. Challenging a friend was planned for
  4 and 5 Jan and is in already, so those days get smaller. The weak point: it was written two days before the release, and two
  real phones have never played each other. The release date did not move.
- Tue 29 Dec, late: on my call, thirteen more Indonesian dishes: tempe mendoan, lumpia, siomay, kambing guling, ikan bakar, klepon,
  onde-onde, gado-gado, ketupat, udang, kue lapis, pempek and es dawet, so 24 in all, and 39 titles. Each round has its own menu of
  eleven, as hard as before in a count with scripted players (GDD.md part 22). A phone with an older copy still plays the same dishes
  as its opponent. Unit tests only. The weak point: nobody has seen the new dishes in a round yet, in a browser or on a real phone.
  The release date did not move.
- Tue 29 Dec, late: on my call, "Cari lawan" says how many are online, with a green dot, and so does the wait for an opponent (GDD.md part
  23). A true number: with few players it will often say 1. Unit tests only. The release date did not move.
- Tue 29 Dec, late: on my call, the result screen has far fewer things on it, with pictures for buttons; a house leads back to the lobby; the
  number online leaves the player out; and who plays the bot is asked to switch when a real person looks for an opponent (GDD.md part 24).
  Unit tests only. The weak point: nobody has seen the new screen or that question on a real phone. The release date did not move.
- Wed 30 Dec, first hours: on my call, calmer questions about a seeker with a bell to stop them, my name off the game, and a public chat in the lobby
  with challenges (GDD.md parts 25 and 26). The chat is one commit of its own and comes out if Wednesday's test goes wrong. Unit tests only. The
  weak point: strangers write to each other a day before the release, and only a list of words stands between. The release date did not move.
- Tue 29 Dec, night: on my call, a challenge between rounds is a large card instead of a thin line (GDD.md part 28). Unit tests only. The release
  date did not move.
- Tue 29 Dec, night: on my call, the picture to send is calmer: the pile alone, one headline, the dare (GDD.md part 29). Looked at in Chrome with 16
  rounds, not on a real phone. The release date did not move.
- Wed 30 Dec, evening: e9aa0f3 is the release version. The repairs of the leaderboard went in by the afternoon, a last one
  for names at 16:34 WIB, and the tests passed at about 20:45 WIB, so nothing had to be taken out. The weak point: only unit
  tests and scripted players, no real phone, and we do not know whether one round is fun for people who did not make it. The
  release date did not move.
- Thu 31 Dec: the game is out and told on Threads at 12:01 WIB, on the day planned. No new player is counted yet. The weak
  point: the last change, the shared address, went in this morning without a full pass of the tests.
- Thu 31 Dec, evening: 2 new players and 8 rounds finished since the release. The first update mends what a player meets first:
  the frozen start screen, then the way into the first round. The party moves to Fri 8 Jan at the earliest, as its drawings are
  heavier than what already freezes. The weak point: few people open the game, and of these repairs only the challenge to a friend
  can bring more.
- Fri 1 Jan: the order of the first update changed again, because "send" was tapped only twice in 85 rounds: passing it on comes
  first, and a new start screen waits. Taking the update back was rehearsed on a copy and gives exactly the version that is live
  now.
