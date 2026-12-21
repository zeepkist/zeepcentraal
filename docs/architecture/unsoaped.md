# Zeepkist Unsoaped

Run `generateUnsoaped` at 00:01 UTC on 1 January 2027 for 2026.
Count activity from 1 January inclusive to the next 1 January exclusive, in UTC.
Super League season summaries include all available rounds in each overlapping season. Annual awards, race margins and player eligibility still use the calendar year.
Show up to six levels per ranking. For short durations, use ns, μs, ms or seconds. Switch to the next larger unit above 99.99 ns, μs or ms. Round to two decimal places after choosing the unit.
Use current values when no dated history exists. Never record extra history.
Count eligible runs on public levels. Exclude banned players. Count public Workshop releases by creation.
A player can qualify through a run, release, vote, favourite or contest entry.

Compare each finish with earlier times, including those before January. Only a faster finish sets a new PB or WR.
Count the first finish too. Sum time saved only where an earlier time exists.
Use the best PB per player and level for medals. Count only the highest tier reached.
For each award, rank positive scores. Equal scores share a place. Sort ties by SteamID.
Divide each place by the number of qualifying players and multiply by 100 for the top percentage.
For ratings, average votes from -2 to +2, add 2 and multiply by 25.
For growth, divide the change by the previous year's value and multiply by 100. Omit ratios with no denominator.
Use 40,075 km per Earth lap, 384,400 km per Moon trip and 42.195 km per marathon.

## Storage

Store community results in `unsoaped(year, stats)` and player results in `unsoaped_player(steam_id, year, stats)`.
Only the two recap tables persist results. Version 1 uses numeric keys for cards.
Each card stores its values in an array. Keep IDs stable. Append new IDs for future cards.
Store SteamIDs as strings inside JSON. Read names and images from the document.

- `v` for the format version
- `d` for the cards.
- `n` for the player name.
- `e` for names
- `i` for image paths
- `t` for playlist entries.

Keep zeroes inside ordered series so months and medal tiers stay aligned.
Hide missing and zero player values. Hide empty sections.

Read `unsoapedRecap(recapYear, playerId)` through GraphQL. Omit the year for the latest edition.
Omit the SteamID for the community. A missing player never falls back to another year.

The job reads one consistent view of the source tables. It writes 20 documents per batch and commits once.
The scheduler catches up after downtime. A completed year stays unchanged unless an internal job sets `regenerate` to true.

## Data limits

Workshop items identify one publisher. Only contests list co-authors.
The database has no complete list of available blocks or decorative blocks.
Omit Workshop collaboration counts, unused block counts, catalogue coverage and decoration stats.
Rank annual finishes against other runs that year. Check PB and WR improvements against all earlier eligible runs.

## Community

### Gravity was busy.

- 1 `the-year-in-numbers` Count eligible records, distinct racers, distinct levels and public Workshop uploads.
- 2 `a-growing-community` Split racers by whether they raced before January. Compare active racers with last year. Show only positive growth.
- 3 `every-millisecond-counts` Count PB and WR improvements. Sum the seconds saved on PBs and multiply by 1,000.
- 4 `a-year-of-racing` Sum finish times and divide by 31,536,000. Sum recorded distances in km.
- 5 `around-the-world` Divide total distance by the length of an Earth lap and a trip to the Moon.
- 6 `a-year-that-never-stood-still` Count runs per month and day. Show the busiest month, busiest date and number of active days.
- 7 `records-by-weekday` Count runs by weekday, starting on Monday.
- 8 `never-race-alone` Count public rooms by opening date and host. Exclude ZeepCentraal. Use peak players, duration and levels played.
- 9 `gtr-versions` Group runs by mod version. Sum patch releases.

### Four wheels optional.

- 10 `every-kind-of-road` Sum km by surface. Combine all ice types. Show the most and least used surfaces with recorded distance.
- 11 `the-sound-of-zeepkist` Sum horn presses and hours. Divide presses by runs with input data.
- 12 `putting-on-the-brakes` Count brake presses and runs without braking. Sum braking time in hours for the community and seconds for players.
- 13 `left-or-right` Sum hours steering each way. Subtract both from the recorded driving time for straight driving.
- 14 `gravity-had-other-plans` Sum seconds in the air and on one, two, three or four wheels.
- 15 `built-for-speed` Use only runs with a recorded peak below 500 km/h. Take the highest peak speed and mean of reported average speeds. Link the level with the fastest average run.

### Beyond Author Time.

- 16 `a-mountain-of-medals` Count PBs by their best medal. Add higher tiers for each step of the mountain.
- 18 `in-a-league-of-their-own` Rank players by levels where they earned Apex this year and no other player earned it by year end.
- 20 `adventure-awaits` Reuse the six medal counts from 16.

### Built by you.

- 21 `a-world-built-by-you` Count releases and distinct creators. A first-time creator has no earlier public release.
- 22 `the-communitys-favourite-tracks` Exclude Adventure levels. Rank the rest by distinct racers and show the first six.
- 23 `the-builders-felt-the-love` Count votes at each value. Rank levels by the combined number of + and ++ votes.
- 24 `the-people-behind-the-tracks` Rank six creators by distinct racers on their releases this year. Count runs and sum racing hours for each creator.

### Block by block.

- 25 `block-by-block` Sum block counts. Calculate the mean and median per level.
- 26 `big-and-small` Count placements by block ID. Show the six most common IDs, mean variety and total variety.
- 27 `track-size-extremes` Find the largest level by block count. For the smallest level, require at least two blocks.
- 29 `the-forgotten-blocks` Find the least used block ID. Count IDs used once.
- 30 `a-year-in-colour` Count block placements using each paint ID. Show the seven largest shares and group the rest.
- 31 `perfect-combinations` Rank block and paint pairs by block placements using each paint.
- 32 `creative-diversity` Average distinct block and paint IDs per level. Find the level with the most block types.
- 33 `checkpoint-to-checkpoint` Sum checkpoints. Show the mean and the six largest counts.
- 34 `powered-by-logic` Use the logic IDs from the mesh export. Count logic blocks, the share of levels using logic and the mean per level that uses logic. Count each level once.
- 172 `most-complex-levels` Show the six levels with the most logic blocks. Break ties by level ID.

### Down to the millisecond.

- 35 `the-big-stage` Rounds, Unique competitors, Entries, Largest round.
- 176 `league-standings` Include seasons that overlap the recap year. Use the first three official places and points from `zsl_season_result`. Count the leader’s wins and podiums across all completed rounds in that season.
- 180 `league-schedule` Count scheduled rounds per season. Show standings as provisional while any round lacks results.
- 177 `league-rounds` Show each round’s winner, distinct competitors and number of levels with results.
- 178 `league-creators` Rank three creators per season by levels played in those rounds. Credit each selected co-author once per pick. Use the Workshop author when submission credits are missing.
- 37 `level-contest-creations` Count frozen contests, entries, distinct authors, entries with multiple authors and published votes.
- 173 `most-voted-contest-levels` Add published contest votes across all categories for each level. Show the six highest totals.
- 38 `award-winning-tracks` Find the level with the most votes for layout, decoration and selection.
- 39 `track-of-the-day` Count events, racers, entries and winners. First-time winners have no earlier win in this series.
- 40 `track-of-the-week` Count events, racers, entries and winners. First-time winners have no earlier win in this series.
- 41 `track-of-the-month` Count events, racers, entries and winners. First-time winners have no earlier win in this series.
- 182 `track-season-podiums` Use official live standings at generation time. Keep the first three players by points then user ID. Preserve tied ranks. Mark seasons provisional until the period ends and all events finish.
- 174 `closest-tournament-finishes` Subtract first place time from second place time. Use each final TOTD, TOTW and TOTM result and each timed ZSL level. Show the six smallest gaps.
- 175 `largest-tournament-margins` Show the six largest gaps from the same results. Both lists show the event, level and both racers.
- Older editions use 36 for combined Super League standings and 42 for a single margin summary.

### Born to Race.

- 43 `the-record-machine` Most records submitted.
- 44 `the-perfectionist` Most Personal Bests set.
- 45 `the-world-record-hunter` Most World Records claimed.
- 46 `the-grinder` Most records submitted on a single level.
- 47 `the-explorer` Most unique levels played.
- 48 `the-speed-demon` Highest average speed on a run with a recorded peak below 500 km/h.
- 49 `the-apex-predator` Most Apex medals claimed.
- 50 `in-a-league-of-their-own-award` So fast, nobody else could beat the Apex medal time.
- 51 `the-marathon-racer` Most time spent racing (completed runs only).
- 52 `the-globetrotter` Most distance travelled (completed runs only).

### Behind the Wheel.

- 53 `the-flying-dutchman` Most time with all four wheels off the ground (completed runs only).
- 54 `the-horn-enthusiast` Most horn presses (completed runs only).
- 55 `the-brake-checker` Most brake presses (completed runs only).
- 56 `the-ice-skater` Most distance covered on Ice (completed runs only).
- 57 `the-mudslinger` Most distance covered on Mud (completed runs only).
- 58 `the-lumberjack` Most distance covered on Wood (completed runs only).
- 59 `the-groundskeeper` Most distance covered on Grass (completed runs only).
- 60 `the-dune-runner` Most distance covered on Sand (completed runs only).
- 61 `the-soap-surfer` Most distance covered on Soap (completed runs only).
- 62 `the-wheel-wizard` Most time spent on just one wheel (completed runs only).
- 63 `the-left-turn-specialist` Favoured left turns more than anyone else (Minimum 10 hours of steering inputs).
- 64 `the-right-turn-specialist` Favoured right turns more than anyone else (Minimum 10 hours of steering inputs).

### Master Builders.

- 65 `the-architect` Most Workshop items published.
- 66 `the-master-builder` Most blocks placed.
- 67 `the-minimalist` highly rated creation with exceptionally few blocks. At least 25 votes and 90% approval.
- 68 `the-maximalist` Most blocks placed in a single level.
- 69 `the-inventor` Most unique number of blocks used.
- 70 `the-rainbow` Most unique number of paints used in a single level.
- 71 `the-colourist` Most unique number of paints used.
- 72 `the-engineer` Most logic blocks used.
- 73 `the-crowd-pleaser` Most positive votes received (+ and ++ combined).
- 74 `the-fan-favourite` Most ++ votes received.
- 75 `the-masterpiece` Highest rated level with at least 15 votes.

### Community Legends

- 76 `the-daily-champion` Most wins in TOTD.
- 77 `the-weekly-champion` Most wins in TOTW.
- 78 `the-monthly-champion` Most wins in TOTM.
- 79 `the-league-champion` Most wins in the Zeepkist Super League.
- 80 `the-dedicated-competitor` Most tournaments entered (ZSL, TOTD, TOTW and TOTM).
- 81 `the-community-cheerleader` Most positive votes given (+ and ++ combined).
- 82 `community-hall-of-fame` Rank players by how many awards they won. Count distinct awards and groups.

### Take another run.

- 83 `explore-the-years-tracks` Exclude Adventure levels from both lists. Show the six levels with the most racers and their record counts. Include the two most entered levels in each tournament series.
- 86 `relive-the-best-runs` Rank winning runs by current level points. Link one replay per level for the six highest scores.

### Annual Unsoaped

- 87 `the-year-unsoaped` Reuse the totals from 1 and the number of awards.
## Player

### You kept rolling.

- 88 `your-year-in-numbers` Records, Personal Bests, World Records, Levels played.
- 89 `your-global-ranking` Use the last, ranked points and total points before each boundary. Omit unranked values.
- 90 `your-first-race` Use the earliest eligible run. Show its date, level and time.
- 91 `your-final-race` Use the latest eligible run. Show its date, level and time.
- 92 `a-year-behind-the-wheel` Racing time hours, Active days, Levels played.
- 93 `your-busiest-month` Count runs by month. Show the busiest month and its total.
- 94 `your-favourite-racing-day` Find the weekday with the most runs.
- 95 `your-racing-streak` Find the longest sequence of consecutive active days. Include both dates.
- 96 `your-busiest-day` Count runs by weekday and find the calendar date with the most runs.
- 9 `gtr-versions` Group runs by mod version. Sum patch releases.
- 97 `your-favourite-track` Rank levels by personal run count. Link the fastest run on each.
- 98 `your-favourite-creator` Group runs by level author. Find the author with the most runs.
- 99 `your-year-on-year-growth` Compare runs, km, Apex levels and competition wins with the previous year. Show only increases.

### Among the fastest.

- 100 `climbing-the-ranks` Read the last rank at the end of January, April, July, October and December.
- 101 `your-rival` Compare points with the next higher ranked active racer.
- 102 `your-most-valuable-personal-bests` Show up to six PBs set this year. Sort by the player’s ranked points (player_decayed_points), highest first.
- 104 `every-millisecond-matters` Time saved on PBs milliseconds, Improvements.
- 105 `your-biggest-improvement` Find the largest gap between the slowest and fastest run on one level.
- 106 `so-close` Compare this year’s PBs with the world record at year end. Exclude the original record holder. Keep ties and show gaps in seconds, ms, μs or ns with up to two decimal places.
- 107 `your-greatest-comeback` Compare ranks for first runs and best runs. Show the largest gain.
- 108 `your-world-record-collection` Rank each player’s best eligible time per level at year end, including earlier years. Count PBs set this year at places 1, 1 to 3, 1 to 6 and 1 to 12. Ties share a place. Each level counts once per cutoff.
- 109 `your-longest-reign` Measure days between a WR and the next faster run or year end. Show the longest reign.

### Your trophy cabinet.

- 110 `your-trophy-cabinet` Bronze, Silver, Gold, Author, Expert, Apex.
- 17 `beyond-author-time` Show the player’s Expert and Apex counts and Apex percentile.
- 112 `your-apex-exclusivity-rate` Count levels where the player earned Apex this year and nobody else earned it by year end. Include earlier years when checking other players. Divide by Apex medals earned this year.
- 113 `your-longest-apex-reign` For those exclusive levels, count days from the first Apex to year end. Show the longest run.
- 114 `untouchable` For sole Apex holders, find the largest gap to second place.
- 115 `your-closest-challenger` Find the runner-up closest to beating the Apex time.
- 116 `your-adventure` Count Adventure levels, series and medals. Divide completed levels by all Adventure levels.

### We heard you coming.

- 117 `how-far-did-you-go` Distance km, Earth laps, Equivalent marathons.
- 118 `your-favourite-surface` Tarmac, Grass, Sand, Ice, Soap, Wood, Mud. Favourite surface, Community tarmac share percent, Your tarmac share percent.
- 119 `your-driving-fingerprint` Steering left hours, Steering right hours, Driving straight hours.
- 12 `putting-on-the-brakes` Count brake presses and runs without braking. Sum braking time in hours for the community and seconds for players.
- 120 `make-some-noise` Horn presses, Honking hours, Horn-free runs.
- 121 `four-wheels-are-optional` Airborne, One wheel, Two wheels, Three wheels, Four wheels.
- 122 `defying-gravity` Airborne time hours, Top percentile percent.
- 123 `your-need-for-speed` Fastest average speed km/h, Run time milliseconds, Level.

### You built it. They raced it.

- 124 `you-built-it-they-raced-it` Count distinct levels first published by this creator this year. Count PBs and runs on released levels. Reuse the block total.
- 125 `your-most-replayed-creation` Rank releases by record count.
- 126 `your-highest-rated-creation` Rank releases by mean rating. Break ties by vote count.
- 127 `your-fan-favourite` Rank releases by distinct racers.
- 128 `your-creative-journey` Group distinct levels by month of first public Workshop release per creator. Show last year’s distinct level total.
- 129 `your-building-legacy` Sum runs and hours on the releases. Count km from other racers only.
- 130 `a-little-love-goes-a-long-way` Count votes received. Divide positive votes by all votes.
- 131 `your-competitive-creations` Count releases in tournaments. Find the level with the most appearances.
- 132 `your-unbeaten-author-times` Compare each author time with the fastest other racer. Count unbeaten times and show the smallest gap.

### You built a world.

- 133 `your-favourite-block` Placements.
- 134 `your-building-scale` Mean blocks, Median blocks, Community mean, Community median.
- 135 `your-biggest-creation` Level, Blocks.
- 136 `less-is-more` Level, Blocks.
- 137 `your-signature-block` Find the most used block. Divide its share by its community share.
- 138 `your-toolbox` Count distinct block IDs.
- 139 `your-signature-paint` Find the most frequent paint ID and its share of block–paint uses.
- 140 `your-colour-palette` Show the five largest paint shares. Group other paints and count distinct IDs.
- 141 `your-favourite-combination` Find the most frequent block and paint pair.
- 142 `your-most-diverse-creation` Sort by distinct blocks, then paints. Show the first level.
- 143 `your-decorative-touch` Omit until the game supplies a reliable list of decorative blocks.
- 144 `your-checkpoints` Checkpoints, Average per level.
- 145 `your-inner-engineer` Count logic blocks and levels with logic. Find the level with the most logic blocks.
- 146 `your-building-efficiency` Divide positive votes, unique racers and hours by blocks placed. Multiply by 100.
- 147 `your-building-style` Omit until decorative blocks can be identified.

### You spread the love.

- 170 `your-favourites` Count current favourites added during the year.
- 171 `your-contest-votes` Count published contest votes cast during the year.

- 148 `your-voting-fingerprint` Count votes given at each value, including neutral.
- 149 `your-favourite-supported-creator` Rank authors by ++ votes given.
- 150 `spreading-the-love` Rank authors by combined + and ++ votes given.

### Made for competition.

- 151 `your-competitive-year` Tournament entries, Victories, Podiums, Competition levels.
- 179 `player-league-seasons` For each qualifying player, show each overlapping season they entered. Read official points and position. Count rounds entered, wins and podiums. Take the best and mean round place across the season. Older recaps use 152 and 153.
- 181 `player-league-rounds` Show official position and points for each round entered in those seasons. Count levels where the player has a positive finishing position.
- 183 `player-track-seasons` Show rank, points, events played, ranked players and top percentage for each ranked season. Divide rank by the full ranked player count before rounding. Both recaps link to the season leaderboard. Group monthly TOTD results by quarter. Show quarterly TOTW results together and annual TOTM results separately. Skip empty slides.
- 154 `your-level-contest-journey` Count submissions, collaborations, levels used in rounds and votes received.
- 155 `your-level-contest-awards` Count top four finishes in layout and decoration votes. Show the highest placed level.
- 156 `your-track-of-the-day-journey` Count entries, wins and podiums. Show best and mean place, points and longest run of consecutive events entered.
- 157 `your-track-of-the-week-journey` Count entries, wins and podiums. Show best and mean place, points and longest run of consecutive events entered.
- 158 `your-track-of-the-month-journey` Count entries, wins and podiums. Show best and mean place, points and longest run of consecutive events entered.
- 159 `your-finest-competitive-moment` Find the smallest winning gap. Link the event and level.

### You left your mark.

- 161 `your-community-awards` List awards with rank 1.
- 162 `your-podium-finishes` List awards with rank 2 or 3. Count each place separately.
- 163 `your-near-misses` Show fourth and fifth places.
- 164 `your-hall-of-fame-placements` Show up to five top ten results, best percentile first.

### Hall of Fame.

- 168 `your-year-compared` Divide hours and levels by the community medians. Divide blocks by the creator mean.

### Annual Unsoaped

- 169 `your-year-unsoaped` Show one personality from the best non-building award, falling back to the best building award. For players without runs, show their other activity.

## Sources

- Group record dates by month, weekday and day. Find streaks by grouping consecutive dates. Use the earliest date to break ties.
- Sum seconds and metres from record statistics. Divide by 3,600 for hours and 1,000 for km. Skip unsupported telemetry.
- Use the last user points history row before each boundary. Compare ranks and points.
- Count votes and favourites by creation. Use their current values. Count distinct racers for each creator.
- Count blocks from level metadata. Read CSV Id and Paints or JSON i and d.n paint slots. Count each paint once per block placement, even if multiple slots use it. Community block and paint totals count each level once; player totals count each level once per creator. Count distinct IDs for variety.
- Group tournament results by start date and series. Count first places as wins and places 1 to 3 as podiums.
- Group Super League results by round. Credit contest submissions to each listed author.
- For each community award, store player score, top percentage and place under the negative card ID.
