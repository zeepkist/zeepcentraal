---
title: Actions
description: Blocks that act on players or spawn objects.
editPath: wiki/level-editor/v18-logic/actions.md
---

Action blocks affect players, level objects, or the display.

## Block 2417 – Toggler Logic Block :tabler-icon{name="eye-off" class="inline-block size-6"}

Hides up to 8 selected blocks dynamically.

Port|Name|Usage
---|---|---
Input 1|Trigger|Hides the selected blocks while the signal is positive.

## Block 2427 – Death Logic Block :tabler-icon{name="skull" class="inline-block size-6"}

Kills the selected player or all players immediately.

Port|Name|Usage
---|---|---
Input 1|Trigger|Kills the selected player on a rising edge.

## Block 2443 – Parking Logic Block :tabler-icon{name="parking" class="inline-block size-6"}

Activates Parking mode when the input is 1. While active, this mode prevents the game from treating the Zeep as too slow if its speed falls below the threshold after exceeding it.

Port|Name|Usage
---|---|---
Input 1|Trigger|Activate parking mode when 1.

## Block 2446 – Force Giver Logic Block (Advanced) :tabler-icon{name="logic-force" class="inline-block size-6"}

Applies a force or velocity change to the Zeep. The block's two main properties determine:

1. **Coordinate System**: the direction in which to apply the change.
2. **Force Type**: the amount of change to apply.

The block can also display particle effects while active:
Name | Effect
--- | ---
None | No additional player effect
Booster | Boost effect according to player settings
Slowster | Slow particles
Feather | Feather and fan effects; enables fan trails on a pure rising edge and disables them on a pure falling edge
Flying | Flying particles
Fan | Flying and fan effects; fan trails are disabled on both pure rising and falling edges

Port|Name|Usage
---|---|---
Input 1|Trigger|Applies the configured force when the signal is 1.
Input 2|X|X-axis value. A non-zero block property overrides the input signal.
Input 3|Y|Y-axis value. A non-zero block property overrides the input signal.
Input 4|Z|Z-axis value. A non-zero block property overrides the input signal.

All axis values are divided by 10k before use.

### Coordinate System

Mode | Motion | Effect
--- | --- | ---
Local | Linear | Uses the Zeep's orientation. A forward push follows its nose, including when it is upside down or sliding.
World | Linear | Uses the level's orientation. An upward push (Y) remains vertical regardless of the Zeep's orientation.
Velocity | Linear | Uses the current velocity vector as the forward axis. A positive Z value accelerates along that vector; a negative value brakes. This direction may differ from the Zeep's nose. See [Simple Telemetry](/wiki/level-editor/v18-logic/signal-generators#block-2440-simple-telemetry-logic-block).
Local rotation | Angular | Uses the Zeep's axes. A rotation around X makes the Zeep roll.
World rotation | Angular | Uses the level's axes. The result depends on the Zeep's current rotation.

See also [Coordinate systems](/wiki/level-editor/v18-logic#coordinate-systems).

> Illustration of Force Giver coming soon.

### Force Type – for linear velocity

In the table, `V` is the [X Y Z] vector provided to the block, `m` is the Zeep's mass, and `Δt` is the physics step duration (1/90 second).

Mode | Effect per step | Depends on mass?
--- | --- | ---
Acceleration | Adds `V × Δt` to velocity. | No
Force | Adds `V × Δt / m` to velocity. | Yes: heavier = less effect
Impulse | Adds `V / m` to velocity. | Yes
Velocity change | Directly adds `V` to velocity. | No

The formulas show that **Impulse** and **Velocity change** apply the input directly. Repeated application can produce a large effect. For sustained thrust, use **Acceleration** or **Force**.

Some examples:
* Apply forward thrust: `Acceleration` + `Local`, with positive Z.
* Brake against the direction of travel, including while sliding: `Acceleration` + `Velocity`, with negative Z.
* Apply a one-time boost: `Velocity change` + the chosen coordinate system, activated for one step.

### Force Type – for angular velocity

In the table, `τ` is the torque vector from the provided [X Y Z] values, `I` is the rotational inertia, and `Δt` is the physics step duration.

Mode | Effect per step | Unit | Depends on inertia?
--- | --- | --- | ---
Acceleration | Adds `τ × Δt` to angular velocity. | radians per second. | No
Force | Adds `τ × Δt / I` to angular velocity. | Torque (Newton-meters) normalized by rotational resistance. | Yes: larger/heavier = less rotation
Impulse | Adds `τ / I` to angular velocity. | Angular momentum (kilogram-meters²/second) normalized by rotational resistance. | Yes
Velocity change | Directly adds `τ` to angular velocity (rad/s). | radians. | No

Some examples:
* Roll the Zeep: `Acceleration` + `Local rotation`, with X-axis torque around `5000` to `10000`.
* Flip the Zeep upside down gently: `Velocity change` + `World rotation`, with X-axis torque around `50000` for one step.
* Increase spin on each step: `Velocity change` + any rotation mode, with a high value.

## Block 2448 – Dynamic Light Logic Block (Advanced) :tabler-icon{name="bulb" class="inline-block size-6"}

Controls a fixed dynamic light. Configure it as a spotlight or point light, with or without volumetric lighting. Spotlights also have a cone angle setting.

Port|Name|Range|Usage
---|---|---|---
Input 1|I|–|Light intensity. The signal is divided by 100 before use. A non-zero signal overrides the block property.
Input 2|R|0–255|Red color value.
Input 3|G|0–255|Green color value.
Input 4|B|0–255|Blue color value.
Input 5|S|–|Illuminated range. The signal is divided by 100 before use. A non-zero signal overrides the block property.
Input 6|A|100–17900|Spotlight cone angle. The signal is divided by 100 to obtain degrees: 100 represents 1 degree. A non-zero signal overrides the block property.

The cone angle value is clamped to the allowed range. A non-positive intensity disables the light.

> Illustration of Dynamic Light coming soon.

## Block 2449 – Property Multiplier Logic Block (Advanced) :tabler-icon{name="tool" class="inline-block size-6"}

Applies multipliers to vehicle physics for all players or one selected player.

Port|Name|Usage
---|---|---
Input 1|Trigger|Applies the configured multipliers when the signal is 1.
Input 2|I|Inverts the Trigger behavior, allowing the effect to be active by default.

Among other settings, the block can adjust:
* forces applied by the arms-up and brake controls;
* rotational speeds and their limits while airborne;
* friction with surfaces;
* suspension settings.

## Block 2450 – State Changer Logic Block :tabler-icon{name="refresh" class="inline-block size-6"}

Changes the Zeep's state, as a state changer gate does. The block can affect all players at once.

Port|Name|Usage
---|---|---
Input 1|Trigger|Changes the state on a rising edge.
Input 2|S|The new state to set. An invalid value is ignored.

Available states:
* 0=Normal
* 1=Soap
* 2=Off-road
* 3=Paraglider
* 4=Bulldozer

## Block 2451 – Physics Cannon Logic Block :tabler-icon{name="logic-cannon" class="inline-block size-6"}

Spawns a selected physics object. Configure its:
* initial velocity (force), with an optional random offset on each axis;
* initial rotation angles, with specific angles or random values;
* lifetime.

Port|Name|Usage
---|---|---
Input 1|Trigger|Spawns the object on a rising edge.
Input 2|I|Object to spawn. A non-zero signal overrides the block property.

Available objects:
Index | Name
--- | ---
1 | `Hooibaal Dynamic`
2 | `Fridge Dynamic`
3 | `Boulder`
4 | `Frikandel`
5 | `Bitterbal`
6 | `Frietje 1`
7 | `Frietje 2`
8 | `Frietje 3`
9 | `Cat`
10 | `Bowling Pin`
11 | `Tumbleweed`
12 | `Trash Can`
13 | `Pakje Dynamic - Cube`
14 | `Pakje Dynamic - Cylinder`
15 | `Pakje Dynamic - Flat`
16 | `Pakje Dynamic - Long`
17 | `Pakje Dynamic - Tall`
18 | `Pakje Dynamic - Wedge`
19 | `Santa Sled`
20 | `Snowman`
21 | `Betonblok Eind`
22 | `Betonblok Rond`
23 | `Betonblok Streep`
24 | `Betonblok`
25 | `Dranghek`
26 | `Geleidebaken Met Lampje`
27 | `Geleidebaken`
28 | `Pion Kaal`
29 | `Pion Streepjes`
30 | `WC`
31 | `Wegafzetting Met Pijl Links`
32 | `Wegafzetting Met Pijl Rechts`
33 | `Wegafzetting Met Werken Bordje`
34 | `Wegafzetting Zonder Bord`
35 | `Author Medal Metal`
36 | `Author Medal`
37 | `Bronze Medal Metal`
38 | `Bronze Medal`
39 | `Coin`
40 | `Gold Medal Metal`
41 | `Gold Medal`
42 | `Silver Medal Metal`
43 | `Silver Medal`
44 | `Supercoin`
45 | `LogicBall - 10kg`
46 | `LogicBall - 100kg`
47 | `LogicBall - 1000kg`
48 | `LogicBall - Deadly 1000kg`
49 | `LogicBall - Deadly Ice 1000kg Variant`
50 | `LogicBall - Ice 10kg Variant`
51 | `LogicBall - Ice 100kg Variant`
52 | `LogicBall - Ice 1000kg Variant`
53 | `LogicBall Small - 2kg Basketball`
54 | `LogicBall Small - 5kg Golf Ball`
55 | `LogicBall Small - 5kg Puck`
56 | `LogicBall Small - 5kg`
57 | `LogicBall Small - Ice 2kg Basketball`
58 | `LogicBall Small - Ice 5kg Golf Ball`
59 | `LogicBall Small - Ice 5kg Puck`
60 | `LogicBall Small - Ice 5kg Variant`
61 | `LogicBall Small - Marble 31kg`
62 | `LogicBall Small - Marble Ice 31kg Variant`
63 | `Dynamic Pumpkin Face 1`
64 | `Dynamic Pumpkin Face 2`
65 | `Dynamic Pumpkin`
66 | `Hooibaal Dynamic Barbed`
67 | `Small Lantern Blue`
68 | `Small Lantern Green`
69 | `Small Lantern Sodium`
70 | `Small Lantern White`
71 | `Wooden Bench`
72 | `Loose Ghost`
73 | `Deacon Mayflower 1`
74 | `Deacon Mayflower Slippery 1`
75 | `Rigid Zeepkist 1`
76 | `Rigid Zeepkist Slippery 1`
77 | `McCall Montpellier 1`
78 | `McCall Montpellier Slippery 1`
79 | `Rigid Tubeframe Zeepkist 1`
80 | `Rigid Tubeframe Zeepkist Slippery 1`
81 | `100 - Tire Barrier Arrow Red White`
82 | `100 - Tire Barrier Check Red White`
83 | `100 - Tire Barrier Bobo Red`
84 | `100 - Tire Barrier Black Red White`
85 | `100 - Tire Barrier Long Red White`
86 | `50 - Big Wheel Stack Black`
87 | `1 - Tire Stack Black White`
88 | `1 - Tire Stack Black`
89 | `Creature Dynamic`
90 | `Monorail Loco Freight Green`
91 | `Monorail Loco NM - Yellow Blue`
92 | `Monorail Loco Steam - Black`

## Block 2514 – GUI Writer Logic Block :tabler-icon{name="pencil" class="inline-block size-6"}

Displays up to two lines of text on the player's screen. Four input signals can supply values for the text.

Port|Name|Usage
---|---|---
Input 1|V1|Signal for `value1`.
Input 2|V2|Signal for `value2`.
Input 3|V3|Signal for `value3`.
Input 4|V4|Signal for `value4`.
Input 5|D|Displays the lines while the signal is positive.
Input 6|C|Clears the lines on a rising edge. The lines are cleared on the next tick.

::content-alert{type="important" title="Warning"}
Only one GUI Writer block should write to a given line at a time. Two blocks can be active if each writes to a different line. For example, one block can write to line 1 and another to line 2, displaying up to eight values in total.
::

When `C` clears the display, an active writer immediately writes its line again.

> Illustration of GUI Writer inputs coming soon.

### Value placeholders

To insert input values into a text line, include a placeholder in the configured text. Use one of these formats:
`[value<n>]` or `[value<n>:<format>]`, where `<n>` is the value number (1 to 4) and `<format>` is one of the following:

* hexrgb: Formats the lowest 24 bits as six uppercase hexadecimal digits.
* hex: Formats a non-negative value as uppercase hexadecimal with at least two digits. Negative values give `00`.
* rgb: Formats the value as an HTML color; see below.
* rgba: Formats the value as an HTML color with an alpha channel; see below.
* hsv: Converts the value to RGB and formats the result as a color; see below.
* hsva: Converts the value to RGBA and formats the result as a color with an alpha channel; see below.
* div100: Divides the value by 100 and displays up to two decimal places.
* div10000: Divides the value by 10k and displays up to four decimal places.
* unicode: Converts a valid Unicode scalar value to a character. Invalid values give an empty string.
* pad3: Pads the value with zeros to at least three characters.
* sign: Displays the value with an explicit sign.
* time: Converts the value, in physics ticks, to a readable time duration.

Color components use decimal values in these formats: `RRRGGGBBB`, `HHHSSSVVV`, with an optional alpha channel (`AAA`) at the end. R, G, B, S, V, and A are clamped to 0–255; H wraps around 360 degrees. The result is uppercase hexadecimal without a `#` prefix.

::content-alert{type="important" title="Warning"}
The time format currently has an issue: its value is off by 1/9000 second per tick. Negative values display as zero, and days are omitted, so hours wrap after 24 hours.
::

Placeholder values can also be used for text formatting, such as changing the color or size. See [Sign Text](/wiki/level-editor/sign-text) for more information about formatting.

> Illustration of GUI Writer formatting coming soon.
