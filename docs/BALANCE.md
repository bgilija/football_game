# Balance

Targets are in `gates/thresholds.json`. The full report is written in M12.

## Shot conversion after M3

Measured by the gates with 6,000 shots each, aimed at a corner, without blocks. All within the targets.

| Situation | weak  | avg   | top   |
| --------- | ----- | ----- | ----- |
| Penalty   | 55.3% | 74.3% | 95.5% |
| 12 m      | 40.5% | 68.9% | 92.0% |
| 16 m      | 16.0% | 34.0% | 71.9% |
| 25 m      | 5.5%  | 6.4%  | 11.6% |

## Success in whole moments

The `avg` bot over 1,000 seeds, before the generator removes hopeless ones. The plan has no targets for
these. A player who does nothing succeeds in 0-15%.

| Moment       | Success |
| ------------ | ------- |
| oneOnOne     | 75%     |
| edgeShot     | 37%     |
| volley       | 59%     |
| header       | 58%     |
| rebound      | 76%     |
| finalPass    | 97%     |
| cross        | 69%     |
| switchPlay   | 94%     |
| oneTwo       | 76%     |
| counter      | 47%     |
| penalty      | 80%     |
| freeKick     | 12%     |
| corner       | 68%     |
| interception | 95%     |
| slideTackle  | 79%     |
| block        | 76%     |
| track        | 81%     |
| clearance    | 80%     |
| getOpen      | 100%    |
| beatOffside  | 46%     |
| wingRun      | 76%     |

The bots aim almost perfectly. A second one behaves like a thumb (it points at the place where the teammate stands, 7 degrees off,
and steers a fifth of a second late), without looking for the best moment. It was measured before and after decisions 122 and 123:

| Moment       | Before | After |
| ------------ | ------ | ----- |
| finalPass    | 46%    | 58%   |
| oneTwo       | 27%    | 52%   |
| corner       | 60%    | 75%   |
| switchPlay   | 36%    | 40%   |
| cross        | 38%    | 36%   |
| interception | 62%    | 79%   |

What is left are mostly balls struck into an opponent.

## Leagues

300 seasons of 20 clubs, 114,000 matches without a played person. All within plan section 7.1.

| Goals per match | Draws | Home wins | Points of the champion |
| --------------- | ----- | --------- | ---------------------- |
| 2.82            | 23.1% | 44.8%     | 83.1                   |

## Whole matches with the played person

Bots between teams of their own level, 24 matches each. Such teams alone would score 1.31 goals per match.

| Bot, position   | Goals | Assists | Team | Rating |
| --------------- | ----- | ------- | ---- | ------ |
| avg striker     | 1.29  | 0.54    | 2.54 | 7.1    |
| avg winger      | 0.63  | 0.96    | 2.29 | 7.1    |
| avg midfielder  | 0.50  | 0.25    | 1.38 | 7.0    |
| avg full back   | 0.00  | 0.54    | 1.13 | 6.7    |
| avg centre back | 0.38  | 0.00    | 1.29 | 6.7    |
| top striker     | 1.67  | 0.83    | 3.17 | 7.8    |
| top winger      | 0.83  | 1.33    | 2.71 | 7.7    |

The bots aim better than most people will, so real players should score less. See decision 65.

## Attributes

The `avg` bot in moments where each attribute should help, 7,200 with the same luck, once with 50 and once with 80.
The last column says how many standard errors the effect is away from nothing (the gate asks for 3).
The last column is from after decisions 122 and 123, the others from before.

| Attribute | 50    | 80    | Standard errors |
| --------- | ----- | ----- | --------------- |
| pace      | 0.161 | 0.188 | 10.4            |
| stamina   | 0.384 | 0.397 | 4.1             |
| strength  | 0.338 | 0.352 | 11.2            |
| technique | 0.453 | 0.472 | 5.8             |
| dribbling | 0.397 | 0.447 | 9.9             |
| passing   | 0.294 | 0.307 | 7.8             |
| shooting  | 0.442 | 0.626 | 35.6            |
| vision    | 0.304 | 0.319 | 5.6             |
| composure | 0.475 | 0.489 | 5.8             |
| defending | 0.210 | 0.258 | 22.7            |

## Careers

Bots from the first contract to the end, one of each position. The potential follows what they make of it.

| Bot  | Ability at 19 | 21    | 24    | 27    | 33    | Matches | Clubs |
| ---- | ------------- | ----- | ----- | ----- | ----- | ------- | ----- |
| weak | 54-56         | 61-63 | 65-69 | 67-72 | 62-67 | 530-650 | 8-14  |
| avg  | 61-63         | 69-71 | 75-78 | 77-81 | 72-76 | 570-750 | 4-10  |
| top  | 65-68         | 74-77 | 81-83 | 84-87 | 79-82 | 700-900 | 8-13  |

The bots change clubs more often than people will.

## Life and money

40 careers of a bot that lives in moderation: a home and a car that suit his income, boots that are not worn out, some staff, and
something nice from time to time. Shares are in percent of everything earned after tax and the agent.

| What                           | Share   |
| ------------------------------ | ------- |
| wages before tax               | 115-145 |
| sponsors before tax            | 25-45   |
| everyday life                  | 23      |
| shopping, less what was sold   | 15-35   |
| staff                          | 8       |
| homes and vehicles             | 8       |
| family                         | 4       |
| saved at the end (plan: 15-35) | 23      |

- Somebody who suddenly buys everything he can, at the age of 18, 20, 23, 26 or 29, owes money after 6 weeks (median of 200
  cases, plan: 4-10). The middle half needs 5 to 11 weeks.
- Since he also has hobbies and goes on journeys (a quarter of his savings at most), he saves 23% instead of 27%. By the age of 24 he
  has postcards from 11 to 19 places, and the two hobbies that he loves are at level 27 to 31 (8 careers).
- An event comes in about 56% of the weeks. The shortest time before the same one came again was 40 weeks.
- Fame reaches about 20 at the age of 20 and 40 to 55 at the best age of an average player.
- At the end of a season he starts a match with 5 to 12 points of energy less, depending on his home and his rest.

## Small games

Medals that bots earn, bronze or better / silver or better / gold, in percent of 200 games. The hands differ in how late they answer, how exactly they
touch, and whether they know the tricks. The unit test asks for bronze for half of the beginners, silver for half of the
average hands and gold for a fifth of the best.

| Game       | Medals              | weak        | avg           | top             |
| ---------- | ------------------- | ----------- | ------------- | --------------- |
| karting    | 46 / 40 / 38 s      | 58 / 0 / 0  | 100 / 79 / 18 | 100 / 100 / 62  |
| bowling    | 45 / 75 / 105       | 98 / 36 / 2 | 100 / 80 / 16 | 100 / 95 / 54   |
| fishing    | 5 / 13 / 25 kg      | 94 / 43 / 6 | 100 / 82 / 24 | 100 / 89 / 31   |
| juggling   | 30 / 75 / 115       | 97 / 1 / 0  | 100 / 80 / 6  | 100 / 100 / 49  |
| basketball | 12 / 24 / 50        | 87 / 24 / 0 | 99 / 70 / 2   | 100 / 100 / 71  |
| pool       | 20 / 40 / 60        | 85 / 38 / 4 | 92 / 64 / 10  | 99 / 83 / 32    |
| golf       | 14 / 10 / 6 strokes | 87 / 35 / 1 | 100 / 89 / 15 | 100 / 98 / 41   |
| bricks     | 15 / 75 / 150       | 56 / 7 / 1  | 99 / 67 / 20  | 100 / 88 / 29   |
| cooking    | 50 / 125 / 210      | 91 / 0 / 0  | 100 / 76 / 0  | 100 / 100 / 97  |
| drums      | 50 / 78 / 90        | 99 / 0 / 0  | 100 / 78 / 1  | 100 / 100 / 100 |
| chess      | 20 / 42 / 90        | 65 / 2 / 0  | 97 / 61 / 0   | 100 / 100 / 63  |
| futsal     | 5 / 46 / 62         | 52 / 1 / 1  | 100 / 63 / 21 | 100 / 100 / 52  |
| rowing     | 50 / 43 / 37 s      | 63 / 1 / 0  | 100 / 62 / 0  | 100 / 100 / 42  |
| photos     | 55 / 75 / 97        | 82 / 22 / 1 | 99 / 73 / 5   | 100 / 100 / 42  |
| drone      | 22 / 78 / 125       | 59 / 0 / 0  | 100 / 75 / 0  | 100 / 100 / 67  |
| quiz       | 30 / 55 / 82        | 76 / 9 / 0  | 99 / 71 / 5   | 100 / 100 / 61  |

Cooking and drums are pure timing, so a program with a steady hand always gets gold there. Nobody has played them on a phone yet.
