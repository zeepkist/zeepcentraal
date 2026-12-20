---
title: Medals
description: How to earn Bronze, Silver, Gold, Author, Expert and Apex medals on ZeepCentraal.
editPath: wiki/zeepcentraal-gtr/medals.md
---

Medals show how your **personal best (PB)** compares with a level's target times. Finish at or below a target time to earn that medal. **A shorter time is harder to beat.**

Your PB shows only the highest medal it earns. An Apex PB counts as one Apex medal, rather than one of every medal. A time slower than Bronze earns no medal.

## The six medals

| | Medal | How to earn it |
| --- | --- | --- |
| ![Bronze medal](/assets/medals/MED_Bronze.png){width="48" height="48"} | **Bronze** | Match or beat the Bronze Time. This is the first medal target. |
| ![Silver medal](/assets/medals/MED_Silver.png){width="48" height="48"} | **Silver** | Match or beat the Silver Time, a harder target than Bronze. |
| ![Gold medal](/assets/medals/MED_Gold.png){width="48" height="48"} | **Gold** | Match or beat the Gold Time, a harder target than Silver. |
| ![Author medal](/assets/medals/MED_Author.png){width="48" height="48"} | **Author** | Match or beat the author's fastest time from validating the level. |
| ![Expert medal](/assets/medals/MED_Expert.png){width="48" height="48"} | **Expert** | Match or beat ZeepCentraal's calculated Expert Time. This is faster than Author Time. |
| ![Apex medal](/assets/medals/MED_Apex.png){width="48" height="48"} | **Apex** | Match or beat ZeepCentraal's calculated Apex Time. This is the hardest medal target. |

## Bronze, Silver, Gold and Author Times

These four targets come from the Adventure level or community Workshop level.

**Author Time (AT)** is the fastest time the level author set when validating their level. The game automatically sets Gold, Silver and Bronze Times based on AT. The author can also set those three times themselves.

You do not need a particular leaderboard position to earn a medal. Your finish time decides which medal you earn.

## Expert and Apex Times

Expert and Apex are exclusive to ZeepCentraal. They use players' times to create two targets faster than AT.

A level needs **at least 10 different players with valid PBs strictly faster than AT**. A PB equal to AT does not count. Each player contributes only one PB.

Once the level meets this requirement, a **seven-day settling period** begins. At the end of that period, ZeepCentraal ranks the 10 fastest qualifying PBs from fastest to slowest.

### How the weights work

Multiply each PB by its share for that medal, then add the results. Round each total down to the nearest millisecond. AT decides which PBs qualify, but it has no weight in either total.

- **Apex** uses the fastest four PBs. The world record contributes 60%.
- **Expert** uses 2nd through 7th place. The world record has no weight.
- **8th through 10th** count towards the 10 players needed. Their times have no weight in either target.

## Worked example

Suppose AT is **40.000 seconds** and these are the 10 fastest qualifying PBs. Each time belongs to a different player.

| PB rank | Time | Apex share | Expert share |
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

```text
Apex   = 35.200 × 60% + 35.800 × 25% + 36.100 × 10% + 36.400 × 5%
       = 35.500s

Expert = 35.800 × 30% + 36.100 × 25% + 36.400 × 20%
       + 36.700 × 12% + 36.900 × 8% + 37.200 × 5%
       = 36.261s
```

| Your PB | Highest medal earned |
| ---: | --- |
| 36.262s | Author |
| 36.261s | Expert |
| 35.501s | Expert |
| 35.500s | Apex |

You can earn Apex without holding the world record. In this example, the fastest PB is still **35.200s**.

## Do the targets change?

Once generated, **Expert and Apex Times stay fixed**. Faster PBs and changes to the formula do not change existing targets. Older levels can therefore have different targets from those you would get with the weights above.

If a level updates its Author Time, Expert and Apex may be recalculated.

Some levels do not have Expert or Apex targets yet. They may still need 10 qualifying players or be in the settling period. If rounding would make the targets equal or put Apex faster than the fastest qualifying PB, neither target is generated.

Player profiles show medal distributions. Leaderboards show the highest medal earned by each time.
