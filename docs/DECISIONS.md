# Decisions

Newest last. Each entry: what, why, alternative.

1. **The repository is public.** The owner chose this instead of the private one in plan section 16.
   No secrets or personal data may ever be committed.
2. **Work happens locally and goes straight to `main`** after each finished unit, by the owner's
   instruction. Plan section 0.1 describes session branches for cloud work.
3. **Own elementary functions (`dmath`).** The language standard lets engines approximate `Math.sin`,
   `Math.exp` and others differently, which would break bit-for-bit results between Android and iOS.
   Alternative: fixed-point arithmetic, which is harder to read and tune.
4. **xoshiro128\*\* generator with labelled forks.** Fast with 32-bit integers, and its state is four
   numbers. Alternative: PCG, which needs 64-bit multiplication.
5. **TypeScript 6.0, not 7.** `typescript-eslint` 8.77 supports versions below 6.1. Revisit when it
   supports 7.
6. **No TypeScript runner.** Node 26 strips types itself, so tools run with plain `node`. This is why
   imports carry the `.ts` extension and enums are not used.
7. **WebKit determinism check only in CI.** It covers the iOS engine without another local download.
8. **All plan thresholds were recorded in M0**, so that later milestones are compared with the
   original numbers.
9. **Exceptions apply only to measured targets.** A line `- [exception] M2 <check>: <reason>` in
   `docs/BLOCKED.md` can excuse a missed target, never a failing test or commit rule.
10. **zod and Capacitor are not installed yet.** Each package is added in the milestone that first
    uses it, after its current documentation is read.
11. **System monospace font for now.** The licensed pixel font arrives with the final graphics.
12. **Placeholder bundle ID `com.pixelkarijera.game`.** Replaced by decision 32. The owner can change it in `app.config.ts`
    before the first store upload; after that it is permanent.
13. **Heights are measured at the centre of the ball**, which starts at 0.11 m. This reproduces the whole
    reference table in plan section 5.1. The drop test measures the underside.
14. **A ball that lands from the air rolls at once.** The plan describes sliding down to 5/7 of the
    speed for ground passes. After a bounce, the 0.8 speed factor already stands for that loss.
15. **Contacts are swept at every speed**, not only above 15 m/s. One rule is simpler and safer.
16. **The net returns only a tenth of its spring force.** With an ordinary damped spring, a 12 m/s goal
    bounced back out onto the pitch.
17. **Random test players stop at the net.** One of 10,000 shots failed because a player ran through the
    net at 8.5 m/s pushing the ball. Players cannot do that in the game, so the scenario was corrected
    and the check kept. 100,000 further shots passed.
18. **The drawn net wave is three times the real one**, which would be only 2-3 pixels.
19. **The pitch is shown at double size** (one art pixel is two logical pixels) unless the start and the
    goal do not fit together, as on short phones. At single size, figures and ball were too small.
20. **Height is drawn at 11.5 pixels per metre**, more than the 8 of the ground. It matches the
    24-pixel figures, so the bar is above the keeper's head and the height of the ball can be read.
21. **Holding the big ball shows the path, lifting the finger strikes.** The plan describes a single
    touch. The preview answers whether the ball will clear the wall. The 1.5 s limit stays.
22. **The run continues when the thumb lifts from the stick**, so that the thumb can reach the player.
23. **Bots meet goalkeepers of their own level** when conversion is measured. With one keeper for all,
    the targets for weak and top players could not hold together.
24. **Vertical error is 0.3 of the sideways error.** The plan gives only the error of direction.
25. **A keeper is unsighted for 0.3 s by a wall** and stands towards the side that it leaves open.
26. **Large boxes over the canvas are 95-97% opaque.** Chromium drops the part of a WebGL canvas under a
    fully opaque box, but mirrored, which leaves holes. `npm run shots` fails if it finds one.
27. **Practice instead of a career for now.** The Play button starts an endless series of chances.
28. **Curl gain is 1.3, the most the plan allows**, after the owner's first play on a phone: the bend was
    hardly visible. It multiplies only the sideways bend. With the lift included, low contacts would
    have flown even higher.
29. **The height of a shot rises gently near the middle of the ball**: 6° + 32° × depth^1.6 instead of the
    straight line in plan section 4.3. The owner found shots balloon-like, and a hard shot from 16 m
    went over from a contact only 28% below the middle. Now that takes 43%. Both ends are unchanged.
30. **The aiming path stays short at free kicks.** A longer preview was offered and refused by the owner:
    the game should not be too easy. Free kicks stay hard on purpose (about 9% for the `avg` bot).
    The wall jumps a little lower, 0.25 m instead of 0.37 m.
31. **The crowd is made of synthetic voices**, not filtered noise, which the owner heard as rustling.
32. **The game is called Pixel Career**, the same in both languages, with the bundle ID
    `com.pixelcareer.game`. The owner chose it on 2026-12-27 instead of the working title in the plan.
    No game with exactly this name was found in the App Store, on Google Play or on Steam. Trademarks
    were not checked.
33. **Supporters chant in the background**, by the owner's wish: a sung tune of our own, a drum and
    claps at 108 beats per minute. It is rendered once into a loop, fades while a shot is in the air
    and stops for a goal. The earlier murmur alone was too quiet and still sounded like noise.
34. **All kinds of moments share one engine and one direction.** The attack goes up the screen also when the
    played person defends, so the goal is always at the top and the controls mean the same.
35. **Ends besides goals count as success**: a chance created by a pass, a won ball, a spoiled attack.
    Practice therefore counts successes instead of goals.
36. **The generator asks for more than the 15% of the plan** and confirms doubtful moments with new luck,
    because a sample can flatter. The gate measures again with luck the generator never saw.
37. **Free kicks stay hard** (about 11% for the `avg` bot, 9% before M3), as the owner wants. The generator
    leaves out the places from which this player has no fair chance, and brings the ball nearer for a
    weak one. Weaker keepers leave the corner behind the wall more open.
38. **A slide is a jerk that ends with a lifted finger.** Without lifting, the start of a run was mistaken
    for a slide.
39. **Without the ball, a lifted thumb stops steering**, and the player goes for a pass that is meant for him.
40. **The passer plays the through ball a moment after he sees the run**, so the runner has to time it.
41. **The centre back scenario ends with the first duel.** A man who was just dribbled past cannot be
    between the ball and the goal.
42. **The canvas has two pixels per logical pixel** where the screen allows it, for a zoom of one and a half.
43. **A dive is at most 3.65 m long.** The formula of the plan has no limit, so from 25 m a keeper reached
    almost four metres to a side and the `top` bot scored just under the 6% of the plan. Changing the
    power of the bots for long shots was tried and dropped, because it only hid the cause.
44. **Changes after the owner played M3** (2026-12-27), numbers 45-52. The owner found passing too hurried,
    the pull awkward, balls from the air unclear, and moments that ended too early.
45. **Running play is shown at three quarters of its speed**, shots in the air at full speed, and the still
    picture lasts 1.2 s instead of the 0.8 s in plan section 4.1. Slowing time instead of the players keeps
    every distance, chance and target as measured.
46. **A kick is drawn back from a fixed button** on the lower right, also with a second finger while the first
    one runs. Pulling on the player, as in the plan, still works. At set pieces the pull starts anywhere.
47. **Near an edge of the screen a shorter pull gives full power**, down to 44 pixels.
48. **A yellow cross shows where a flying ball comes down.**
49. **Volleys, headers and clearances are a small game**, the owner's idea: stand in the circle in time, then
    tap the big ball that flies across the screen. It leaves away from the side that was tapped, and from
    the top it goes down into the ground. Standing nearer to the middle gives more power. This replaces
    drawing the kick back before the ball arrives.
50. **Play goes on after a post, a save, a block or a tackle** until an opponent controls the ball, it is out,
    the keeper holds it or time runs out. The result names the last attempt. The conversion targets
    still measure only the first shot, because a goal from the rebound is another shot.
51. **An attack counts as stopped only when somebody has the ball.** Attackers are not whistled offside while
    the played person defends: that silently ended most interceptions before he reached the ball.
52. **The schedule of computer players counts from the kick at set pieces**, so that waiting before a free kick
    does not change what happens after a rebound.
53. **Teammates keep four metres apart instead of 3.6**, and push harder to do so. With longer moments, two
    defenders running back side by side sometimes stayed too close, and the check of plan section 6.2
    fell to 94.5%.
54. **Two fixed controls at the bottom, the owner's idea**: the stick on the left, a button on the right. This
    replaces the floating stick of plan section 4.1 and the pull on the player (decision 46), because the
    player kept getting under the finger. Decisions 22 and 38 no longer apply: he stops when the thumb lifts.
55. _(Partly replaced by 58.)_ **The button works only with the ball at the feet** and is grey otherwise. A finger that already waits on it
    starts the kick when the ball arrives. Shooting a rolling ball before controlling it is gone, for bots too.
56. **In defence the button slides** the way he runs, or faces when he stands. The swipe is gone.
57. **The played person stays near the middle of the picture**, at most 16% of the width to a side, and above
    the controls. Kinds that need a wider view are shown smaller, and for passes
    on small phones he may be 32% to the side, or the receivers would not be seen. Near the touchline the end of the
    stadium still pushes him to the side.
58. **The button slides whenever he does not have the ball**, also in attack, instead of turning grey, by the
    owner's wish. It is see-through only while he gets up. A slide reaches loose balls 1.6 m away, and he
    needs 0.3 s to get up with one. A finger waiting on the button no longer starts a kick.
59. **The controls are measured in CSS pixels** and sit close to the bottom edge. Before, they grew with the
    pixels of the picture, about 40% on dense screens, which the owner saw as too large. Downwards there
    is now less room to pull, so full power takes 78 pixels instead of 120 (decision 47).
60. **Hints are above the controls**, because thumbs covered them below.
61. **The view follows a shot into the goal** and zooms in half a step, with the goal always in the picture. It
    returns to the player when play goes on after a rebound.
62. **A slide is drawn feet first in eight directions**, with a knee on the ground before and after it, flying
    grass and a track that stays. The lying figure is kept for players who were knocked over.
63. **A match is a second state machine** next to the moment: `Match.advance()` plays one minute, and a moment is
    a question that has to be answered with `resolve()`. The state is plain data, so M6 can save it anywhere.
64. **Goals are drawn from chances.** Each chance gets a field of the threat map and its quality, and the rate of
    chances is divided by the average quality, so the expected goals are exactly those of plan section 7.1.
65. **What the moments bring is taken from the team**, at least the share of plan section 7.2 and at most 60%. The
    plan expects an average player to stay at the league average, but its conversion targets make a chance
    worth about 0.25 goals, so six of them bring more than a share of 35%. A good striker therefore lifts his
    team, about a goal per match for the `avg` bot. Alternative: chances that fail for no visible reason.
66. **Passes that arrive go on as a chance of the team**, 10-20% for a goal, which counts as his assist.
67. **He takes every penalty and free kick that he wins**, as an extra moment.
68. **A tenth of the tackles won against him are fouls.** Before, nobody was ever whistled against him. With 15%
    a player who did nothing succeeded too often.
69. **Poor moments cost 60% of what good ones bring**, so that trying is worth it.
70. **A moment without a fair chance is replaced by getting open.** Tired or weak players sometimes had no
    solvable free kick within 24 tries, which would have stopped the match.
71. **A single match against a chosen opponent stands in for the career** until M6. Clubs and surnames are
    invented or common and come from `packages/content`. All moments remain available as practice.
72. **A result in a match goes on by itself after 2.6 s**, so that a match lasts 2.5 to 4 minutes.
73. **The pixel font Jersey 15 arrived in M4** instead of M10, because the independent review asked for it. Six open
    fonts were compared. Pixelify Sans was tried first, but its 2 and 8 and its 5 and S look alike.
74. **City names in Europe are written by hand** in their own language, the others come from Natural Earth. It knows
    too few cities of small countries and uses English names, and the free Wikidata server could not answer
    for whole countries. A city may have several clubs.
75. **Lists of real names are committed only as test data** (`tests/data`): 11,762 clubs from openfootball (CC0) and
    1,442 famous players from Wikidata (CC0), in a normalized form that is of no use for anything else.
76. **Results are calculated when somebody looks at them.** They follow from the seed, the strengths and the
    leagues, which only change once a year. The save holds no tables, so twenty years need less than 100 KB,
    and every league of the world is played match by match. The plan expected short cuts for far countries.
77. **Played matches overrule calculated ones.** Only results of the followed club are stored, until the season ends.
78. **Players are calculated as well.** Every place in a squad has generations with their own seed, so people age,
    leave and are replaced without being saved. Transfers in M6 will need exceptions to this.
79. **Small leagues meet more often**: four times with ten clubs, three times with eleven or twelve.
80. **The average strength of a country never changes.** Clubs rise and fall within it. Otherwise the noise of many
    years would move whole countries.
81. **Seasons can already be played with a club**, before careers exist. The person plays or skips the matches of
    the club and has fixed attributes a little above it. This makes the world playable now.
82. **zod checks name packs** (its small build). Saves are checked by a hash and a version, because only the game
    writes them.
83. **Changed names are kept outside of the saves**, for all games together, so a bad pack can never damage one.
84. **Disputed territories are left out** of the list of countries and of the cities, so that the game takes no side.
    The owner can change both lists in `tools/world`.
85. **A match is skipped only after a second yes**, asked for by the owner. The computer then plays his part a little
    worse than a good thumb would, so that playing pays off without being a must.
86. **Boys play for the youth side.** With an ability of 38, as the plan demands, nobody could play for a first team.
    Whoever is not in the squad and at most 20 years old plays on the same day for the youth side, against
    people of his own level. These results do not count for the table.
87. **Any club can be chosen at the start.** A weaker one gives a chance sooner, a stronger one pays more.
88. **Every attribute has an effect that is measured**: 7,200 moments with the same luck, once with 50 and once with 80.
    New are strength in duels and in the air, vision (more room and slower opponents), composure against
    pressure, technique for balls from the air, and passes that are easier to control. Everything is
    neutral at 50, so that the measured targets of M2 to M4 stay valid. Stamina matters twice as much as before.
89. **Three exercises are new kinds of moments without opponents** (targets, slalom, gates), the other two are the free
    kick and the interception. A training that is not done counts 0.6, a mastered one (1.1 or better once) 0.9.
90. **A quarter of the missing energy comes back every week** on top of the 45 points of the plan. Otherwise a young
    player with little stamina would run empty although he rests.
91. **The best goal scorers are estimated.** Everybody has a fixed share of the goals of his club for a season, because
    the goals of others are not recorded.
92. **Qualifying matches of nations exist only in years with a tournament**, two of four. In the others nothing is played.
93. **Whoever has no contract always gets offers** and has to take one, so the game can never stop there.
94. **Money is only counted.** Taxes, costs and everything to buy come with M7, so wages are not balanced yet.
95. **Old saves become careers** of a man of 22 who is a little better than his club, as he was before.
96. **A limit of our own in `thresholds.json`**: `attributes.effect.standardErrors`. The plan asks for a significant
    effect and names no number.
97. **The match is heard while it runs by itself**, asked for by the owner: supporters cheer for a goal of the own team,
    groan for one of the opponents, and the referee whistles three times at the end. Goals that were already heard
    on the pitch are not repeated. The chant therefore begins with the kick-off and not with the first moment.
98. **The log shows at least five events on the smallest phone.** The newest is on top, marked, and drops in from above.
    Older ones fade and can be reached by scrolling.
99. **What he does with a week is optional.** Three actions, two in a week with two matches. What is not used is lost, and
    "Suggest a week" fills it for those who only want to play. After the last match the week stays open while
    actions are left, so nobody loses them by playing first. Every week now stops, also in the summer.
100. **Training is one of the actions**, once a week. A day of rest is an action of its own.
101. **An event waits until the week ends.** Matches can be played before it is answered. The effects of a choice are
     hinted at in words that are made from the numbers, so that a hint can never be wrong.
102. **Only events that come by themselves count towards the 200.** The 40 later steps of chains are extra. An event
     comes in about half of the weeks. The same one needs at least 40 weeks before it can come again.
103. **Money in events is counted in weekly wages**, so that a choice hurts a boy and a star alike.
104. **People remember answers.** Coach, partner, agent and three teammates keep twelve memories. Together these decide where
     the relation drifts to when nobody looks after it. The strongest one is shown when an event is about that person.
105. **The coach of a club changes every three to five seasons**, known from the seed. The new one knows nothing.
106. **The tiredness of a long season** (up to 30 points) is not slept away. Full recovery every week, as section 10.1 gives
     it, would have made rest, homes, cooks and physiotherapists useless.
107. **Boots have a ground because one match in five is played in the rain.** The pitch looks the same until M10. Boots on the
     wrong ground help half as much.
108. **Buying needs no action.** The action "shopping tour" makes everything 12% cheaper for a week instead.
109. **Bank and staff look at the income.** Instalments may take half of it and wages of staff 45%. The first
     instalment comes after four weeks. Somebody who buys everything is below zero after 6 weeks (median).
110. **After ten weeks below zero the bank sells things** until the debt is gone and turns the rest into a repayment
     plan. Whoever acts before can sell things himself, agree on a plan, or borrow from the agent.
111. **Nothing about collections is saved from week to week.** Their value follows from the seed and the date.
112. **Partners are met from the age of 18**, by going out. Whom he wants to meet is asked once. The texts never say
     whether the partner is a woman or a man.
113. **Sponsors ask for one promise and one appearance in nine weeks.** One appearance covers two contracts. At most
     five contracts at a time and one in each field.
114. **Old saves get a life** with the opinions they had and a fifth of all wages as savings.
115. **All 245 events were read by two independent readers**, who corrected 270 places, most of them too literal Serbian.
     The plan asks for a tenth. The first sample was not good enough to stop there.
116. _(Size replaced by 124.)_ **Every kind of thing has a picture of 12 x 12 pixels** in `things.ts`, tinted with the colour of the thing. The first
     review found that a shop without pictures looks like a list of data.
117. **The game comes to the phone in two ways before M13**, asked for by the owner: as a page that can be installed and as an
     APK, both made from every version of `main` and offered on one page of GitHub Pages. The workflow does not wait for the
     other checks, so a version can be tried minutes after a push. The page lists the last 20.
118. **The service worker is our own** (`tools/offline-plugin.ts`, about 40 lines) instead of a plugin. It answers only for the files
     of its own version. A new version is offered on the title screen and never replaces the running one by itself.
119. **All versions in the browser share their saved games**, because they have the same address. A save of a newer version is
     refused by an older one. Games move between places as files.
120. **The key for test versions belongs to the owner** and is made on the computer of the owner. Without it the APK is signed
     with a key that changes, and the old app has to be removed before a new one can be installed.
121. **The back button of the phone does what the button on the screen does.** It leaves the game only from the title.
122. **Passes are helped, by the owner's wish after playing on a phone** (2026-12-31). A pass that points roughly at a teammate, or
     at the place where he stands, is turned to where he will be, and its power is corrected by at most 20% down and 30% up
     (`match/guide.ts`). The dotted line shows the corrected path, and white corners on the grass show who gets the ball. The
     error of the kick, opponents in the way and offside stay, so choosing the right man is the difficult part. Shots are never
     helped, and the line did not become longer (the owner refused that for free kicks).
123. **The played person gets a loose ball from 1.4 m** instead of 1 m, 1.25 m against a pass of the opponents, and makes part of
     the last steps by himself unless the thumb steers away. A first touch fails less often, and the ball stays near him. Before,
     the help ended as soon as the thumb moved, and even in the right place he often let the ball run through.
124. **Menus and things have coloured pictures of 24 x 24 pixels**, by the owner's wish (2026-12-31): the plain signs of 9 x 9 could not
     be recognised without the text. `brush.ts` draws shapes, adds light, shade and a dark edge; `icons.ts` holds the pictures of
     the menus and `things.ts` those of the shop. Plain signs in the colour of the text remain only for buttons such as back, plus
     and edit. Injuries are a plaster and not a red cross, because that emblem is protected by law.
125. **M8 is built in four parts**, agreed with the owner: the map with the first four small games, then the other games with hobbies
     and journeys, then ways to earn, then the casino and the gate. Every part goes to the phone.
126. **The city has 18 places without the casino**, so that it stays complete when the casino is switched off. The park was added to the
     list of the plan. Each country has one of 12 looks (`packages/content/src/cities.ts`), and the town of the club gives its name.
     Some places need fame, savings or a larger town, whose size follows from the strength of the club.
127. **The first four games use four different hands**: steering with a brake, a swing of the finger, hold and let go, and tapping.
     Their rules are pure simulation in `packages/core/src/fun`, and they are drawn on a plain canvas without Phaser.
128. **The first game of every kind is free**, because nobody has money in his first week. After it the game is open in the Arcade,
     where it costs nothing and brings no prizes. A medal is paid once, and only for games in the city.
129. **A game that was paid is saved before it begins.** Leaving it asks first and does not give the action back.
130. **Targets are parts of the goal instead of a circle**, by the owner's wish (2026-12-31): first one half, then two different
     quarters. Every hit is worth at least 0.75 and more near the post. The circle of 1.8 m was too hard with a thumb.
131. **A teammate gives the ball back in a one-two when the played person is free**: 1.6 m of room and a pass that he expects to
     arrive, for which he plays it ahead in his mind (`Moment.clone`). A double tap gets it at once, and after two seconds or just
     before the offside line he plays it anyway. After one second he can be robbed. The marker watches the ball for a moment.
132. **Bicycles have no age limit.** Everything with a motor still needs an age of 18.
133. **Decisions have no obvious answer any more**, by the owner's wish (2026-12-31). Before, one answer was clearly the best in 91 of 245
     events, 297 of 693 answers had no disadvantage and only 37 a risk. Now every answer has a price, 23% may go wrong, and the
     chance depends on fame, calm or a relation. The hint says whom an answer is about and that it is risky, but not who will like
     it. A test refuses events that break these rules. Reactions by character and more late consequences may follow.
134. **Six more games: one hoop, pool, mini golf, brick breaker, pancakes and drums.** The first three share one hand, pulling back and
     letting go (`pull.ts`), because it is exact with a thumb and can be taken back. The line of a throw shows only its first half
     second, and the line of a shot ends at the first ball.
135. **A game can be played in more than one place.** Golf is open from the first week as mini golf in the park, and again on the golf
     course with sponsors, which needs fame and a larger town. Drums are a machine in the arcade hall.
136. **Bricks are worth more the longer the ball stays in play**, up to four points, and the last two bricks of a wall do not have to be
     found. Without it an exact hand did not get more points than an average one, because the time was the only limit.
137. **The last six games are chess, futsal, rowing, photographs, a drone and a quiz**, so that there are 16. Each has another hand again:
     choosing, running and letting go, a rhythm of two thumbs, looking and letting go, flying, and knowing.
138. **Chess puzzles are all mate in one move.** A program laid out positions and kept 84 with exactly one solution, and the test checks
     every one of them with the same rules (`chess-rules.ts`). Castling and capturing in passing do not occur. Every puzzle can
     also come mirrored.
139. **The words of the quiz are apart from the other texts** (`ui/src/i18n/quiz.ts`), because the two languages stand side by side there.
     The questions avoid names of clubs, competitions and living persons, as the rest of the game does.
140. **The other man in futsal is slower than the played person** and sees what happens 0.22 s later. He plays honestly with the same
     ball and the same walls.
141. **Twelve hobbies with levels 1 to 50** (`life/hobbies.ts`). An afternoon is worth 10 points and can be had once a week for each hobby.
     Level 5 takes two afternoons and level 50 about 190, so that one of them can be completed in four years. Each gives something
     small all the time, which grows with the level: energy, calm, fewer injuries or a relation. There are titles at 5, 12, 22, 35 and
     50, and 23 events that only happen to somebody who is good enough. Nothing is lost when he stops.
142. **The six weeks after a season have five actions** (phases 42 to 47 of his country). The four weeks before the next season are usual ones.
143. **Journeys take three actions, and only one fits into a week.** There are 31 places, alone or with partner, family or teammates, which changes
     the price and what it is good for. The first card from a place goes into the album in colour, the others stay grey. On every
     second journey he meets somebody: 8 events, which come at once and only when nothing else waits for an answer.
144. **Three ideas for the week** stand above the usual actions. Places and hobbies that he likes come more often, but one of the three is
     always something that he has never done, as long as there is such a thing. Plan section 10.8 asks for 30%. The button that fills
     the week stays as it was, for people who only care about football.
145. **Places and sights on postcards are real**, because names of cities and countries belong to nobody. Statues and churches that stand for a
     religion were left out.
