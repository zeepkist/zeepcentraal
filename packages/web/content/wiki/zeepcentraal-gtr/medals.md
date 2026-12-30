---
title: Medals
description: How to earn Bronze, Silver, Gold, Author, Expert, Apex and Phantom medals on ZeepCentraal.
editPath: wiki/zeepcentraal-gtr/medals.md
---

Medals represent how fast your **personal best (PB)** is compared to a level's target times. Each medal has a progressively faster target time, which you must match or beat to earn it.

Only the highest medal earned by your PB counts towards your medal collection. For example, an Apex PB counts as one Apex medal, rather than one of every medal below it. If your PB is slower than Bronze Time, no medal is awarded.

## The seven medals

| | Medal | How to earn it |
| --- | --- | --- |
| ![Bronze medal](/assets/medals/MED_Bronze.png){width="48" height="48"} | **Bronze** | Match or beat the Bronze Time. This is the first medal target. |
| ![Silver medal](/assets/medals/MED_Silver.png){width="48" height="48"} | **Silver** | Match or beat the Silver Time, a harder target than Bronze. |
| ![Gold medal](/assets/medals/MED_Gold.png){width="48" height="48"} | **Gold** | Match or beat the Gold Time, a harder target than Silver. |
| ![Author medal](/assets/medals/MED_Author.png){width="48" height="48"} | **Author** | Match or beat the author's fastest time from validating the level. |
| ![Expert medal](/assets/medals/MED_Expert.png){width="48" height="48"} | **Expert** | Match or beat ZeepCentraal's calculated Expert Time. |
| ![Apex medal](/assets/medals/MED_Apex.png){width="48" height="48"} | **Apex** | Match or beat ZeepCentraal's calculated Apex Time. |
| ![Phantom medal](/assets/medals/MED_Ghost.png){width="48" height="48"} | **Phantom** | Match or beat the world record at the time Phantom was generated. |

Medals are awarded based on your PB, not your leaderboard position. You do not need to maintain a particular ranking to keep a medal.


## Bronze, Silver, Gold and Author

These four medal times are defined by the Adventure or community Workshop level.

**Author Time (AT)** is the fastest time set by the level author when validating their level. Zeepkist automatically calculates Bronze, Silver and Gold Times based on AT, although the author can also set these three times manually.


## Expert and Apex

Expert and Apex are exclusive to ZeepCentraal and provide additional challenges for players who have already beaten Author Time.

Unlike the official medals, Expert and Apex Times are calculated using the fastest PBs set by the community. Both targets are faster than Author Time, with Apex being the more challenging of the two.

### Generation requirements

Before Expert and Apex Times can be generated, a level must meet the following requirements:

- At least 10 different players must have a valid PB faster than Author Time.
- PBs that match Author Time exactly do not qualify.

Once these requirements are met, a **seven-day settling period** begins, giving players additional time to improve their PBs before the medal times are calculated.

At the end of this period, ZeepCentraal uses the 10 fastest qualifying PBs to generate Expert and Apex Times.

### How medal times are calculated

Both medal times are calculated using weighted averages, with greater emphasis placed on the faster qualifying PBs.

- **Expert** uses the PBs ranked 2nd to 7th, excluding the world record.
- **Apex** uses the four fastest PBs, with the world record contributing 60% of the calculated time.
- **8th to 10th place** count towards the generation requirements but do not directly influence either medal time.

Author Time determines which PBs qualify but does not directly contribute to either calculation.

The resulting medal times are rounded down to the nearest millisecond.

### Worked example

Consider a level with an Author Time of **40.000 seconds** and the following 10 fastest qualifying PBs, each set by a different player.

| PB rank | Time | Apex weight | Expert weight |
| --- | ---: | ---: | ---: |
| 1st | 35.200s | 60% | 0% |
| 2nd | 35.800s | 25% | 30% |
| 3rd | 36.100s | 10% | 25% |
| 4th | 36.400s | 5% | 20% |
| 5th | 36.700s | 0% | 12% |
| 6th | 36.900s | 0% | 8% |
| 7th | 37.200s | 0% | 5% |
| 8th | 37.500s | 0% | 0% |
| 9th | 38.000s | 0% | 0% |
| 10th | 38.400s | 0% | 0% |

Each qualifying PB is multiplied by its respective weight, and the results are added together to calculate the medal time.

```text
Apex   = 35.200 × 60% + 35.800 × 25% + 36.100 × 10% + 36.400 × 5%
       = 35.500s

Expert = 35.800 × 30% + 36.100 × 25% + 36.400 × 20%
       + 36.700 × 12% + 36.900 × 8% + 37.200 × 5%
       = 36.261s
```

Using these calculated medal times, the following PBs would earn:

| Your PB | Highest medal earned |
| ---: | --- |
| 36.262s | Author |
| 36.261s | Expert |
| 35.501s | Expert |
| 35.500s | Apex |

Notice that you do not need to hold the world record to earn an Apex medal. In this example, the world record is **35.200s**, whilst Apex Time is **35.500s**.

## Phantom

Phantom is the highest and most challenging medal available on ZeepCentraal, providing an additional target for levels where multiple players have surpassed Apex Time.

Unlike Expert and Apex, Phantom Time is not calculated using a weighted average. Instead, it captures the world record at the time the medal is generated.

### Generation requirements

Before Phantom Time can be generated:

- The level must already have an Apex Time.
- At least 10 different players must have a valid PB faster than Apex Time.
- PBs that match Apex Time exactly do not qualify.

Once these requirements are met, a **seven-day settling period** begins.

At the end of this period, the fastest eligible PB is used as Phantom Time.

### Worked example

Suppose a level has an Apex Time of **35.500s**. Once 10 different players have beaten this time and the settling period has ended, Phantom Time is generated using the fastest eligible PB of **35.200s**.

| Your PB | Highest medal earned |
| ---: | --- |
| 35.500s | Apex |
| 35.201s | Apex |
| 35.200s | Phantom |
| 35.100s | Phantom |

Phantom Time remains at **35.200s** even if a new world record of **35.100s** is set.

This means multiple players can earn a Phantom medal without needing to hold the current world record, but beating the medal time will be very difficult to achieve.

## Do the targets change?

Once generated, **Expert, Apex and Phantom Times remain fixed**.

Subsequent improvements to players' PBs, new world records and changes to the calculation formula do not affect existing medal times. As a result, older levels may have medal times that differ from those produced by the current formula.

The exception is when a level's Author Time changes. In this case, Expert, Apex and Phantom Times may be reset and recalculated.

## Why are some medals unavailable?

Not every level has Expert, Apex or Phantom Times. A medal may be unavailable because:

- Not enough players have beaten the required medal time.
- The seven-day settling period is still in progress.
- The calculated Expert and Apex Times would be identical after rounding.
- The calculated Apex Time would be faster than the fastest qualifying PB.

If either of the last two conditions occurs, neither Expert nor Apex Time is generated.

Phantom Time can only be generated once Apex Time exists and its own generation requirements have been met.

## Where can I see my medals?

Your ZeepCentraal player profile displays your medal collection, including the number of medals you have earned of each type.

Level leaderboards display the highest medal earned by each player's PB, allowing you to see how your and other player's times compare with the medal targets.
