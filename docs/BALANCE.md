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
| volley       | 54%     |
| header       | 57%     |
| rebound      | 71%     |
| finalPass    | 83%     |
| cross        | 70%     |
| switchPlay   | 91%     |
| oneTwo       | 71%     |
| counter      | 46%     |
| penalty      | 81%     |
| freeKick     | 12%     |
| corner       | 60%     |
| interception | 81%     |
| slideTackle  | 79%     |
| block        | 75%     |
| track        | 77%     |
| clearance    | 78%     |
| getOpen      | 100%    |
| beatOffside  | 38%     |
| wingRun      | 77%     |

## Leagues

300 seasons of 20 clubs, 114,000 matches without a played person. All within plan section 7.1.

| Goals per match | Draws | Home wins | Points of the champion |
| --------------- | ----- | --------- | ---------------------- |
| 2.82            | 23.1% | 44.8%     | 83.1                   |

## Whole matches with the played person

Bots between teams of their own level, 24 matches each. Such teams alone would score 1.31 goals per match.

| Bot, position   | Goals | Assists | Team | Rating |
| --------------- | ----- | ------- | ---- | ------ |
| avg striker     | 1.25  | 0.54    | 2.50 | 7.0    |
| avg winger      | 0.71  | 0.67    | 2.17 | 7.1    |
| avg midfielder  | 0.50  | 0.42    | 1.63 | 7.2    |
| avg full back   | 0.00  | 0.33    | 1.13 | 6.7    |
| avg centre back | 0.33  | 0.17    | 1.33 | 6.7    |
| top striker     | 1.71  | 0.83    | 3.08 | 7.7    |
| top winger      | 0.79  | 1.13    | 2.75 | 7.5    |

The bots aim better than most people will, so real players should score less. See decision 65.

## Attributes

The `avg` bot in moments where each attribute should help, 7,200 with the same luck, once with 50 and once with 80.
The last column says how many standard errors the effect is away from nothing (the gate asks for 3).

| Attribute | 50    | 80    | Standard errors |
| --------- | ----- | ----- | --------------- |
| pace      | 0.161 | 0.188 | 11.8            |
| stamina   | 0.384 | 0.397 | 3.8             |
| strength  | 0.338 | 0.352 | 11.7            |
| technique | 0.453 | 0.472 | 8.3             |
| dribbling | 0.397 | 0.447 | 11.2            |
| passing   | 0.294 | 0.307 | 6.0             |
| shooting  | 0.442 | 0.626 | 37.5            |
| vision    | 0.304 | 0.319 | 5.9             |
| composure | 0.475 | 0.489 | 6.2             |
| defending | 0.210 | 0.258 | 23.3            |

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
| saved at the end (plan: 15-35) | 30      |

- Somebody who suddenly buys everything he can, at the age of 18, 20, 23, 26 or 29, owes money after 6 weeks (median of 200
  cases, plan: 4-10). The middle half needs 5 to 11 weeks.
- An event comes in about 56% of the weeks. The shortest time before the same one came again was 40 weeks.
- Fame reaches about 20 at the age of 20 and 40 to 55 at the best age of an average player.
- At the end of a season he starts a match with 5 to 12 points of energy less, depending on his home and his rest.
