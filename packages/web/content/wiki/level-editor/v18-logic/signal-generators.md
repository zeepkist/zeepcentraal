---
title: Signal generators
description: Blocks that provide signals, including time and trigger-based outputs.
editPath: wiki/level-editor/v18-logic/signal-generators.md
---

Signal generators provide data to other logic blocks. They can output a single value or a set of related values.
Their block properties determine what they output.

## Block 2413 – Trigger Logic Block :tabler-icon{name="logic-trigger" class="inline-block size-6"}

Counts dynamic objects inside the block's volume. The Trigger Filter block property determines which objects are counted.
Dynamic objects include:
* physics objects, such as the original Logic Balls;
* Zeep;
* objects attached to movers.

These filters are available:
* Everything: no filter.
* Except Zeepkist: excludes Zeeps.
* Only Zeepkist: counts any Zeep.
* Player *n*: counts the Zeep assigned to the specified player.

::content-alert{type="notice" title=""}
Outputs 0 for the first 10 ticks.
::

Examples:
* A mover platform and a Zeep produce a count of 2.
* A Zeep and a detached wheel also produce a count of 2 because they are separate objects.

> Illustration of Trigger coming soon.

## Block 2414 – Generator Logic Block :tabler-icon{name="logic-generator" class="inline-block size-6"}

Outputs the value set in the Signal Power block property.

## Block 2429 – Ticker Logic Block :tabler-icon{name="logic-ticker" class="inline-block size-6"}

Outputs the current logic tick.

> Illustration of Ticker coming soon.

## Block 2430 – DateTime Logic Block 🧀 :tabler-icon{name="logic-date-time" class="inline-block size-6"}

Outputs the current date and time components. This is an unfair block because its output depends on the current time, which the mapper cannot control. Enable the Use UTC Time block property to use UTC instead of local time.

Output|Range|Component
---|---|---
Output 1|–|Year
Output 2|1–12|Month
Output 3|1–31|Day
Output 4|0–23|Hour
Output 5|0–59|Minute
Output 6|0–59|Second

> Illustration of DateTime coming soon.

## Block 2438 – Player Input Logic Block :tabler-icon{name="logic-player-input" class="inline-block size-6"}

Outputs the selected player's controller inputs.

Output|Range|Signal
---|---|---
Output 1|0–1|Arms-up state
Output 2|0–1|Brake state
Output 3|0–1|Digital left state
Output 4|0–1|Digital right state
Output 5|0–10000|Analog left steering value
Output 6|0–10000|Analog right steering value
Output 7|0–1|Horn state

::content-alert{type="notice" title=""}
Steering values are normalized to the specified range.
::

## Block 2440 – Simple Telemetry Logic Block :tabler-icon{name="ruler-measure" class="inline-block size-6"}

Outputs telemetry for the selected player's Zeep. Select a variant in the block properties.

> Illustration of Simple Telemetry coming soon.

### Variant 1 – Speed and Heading telemetry

Output|Range|Signal
---|---|---
Output 1|–|Velocity Magnitude (km/h) (x100)
Output 2|0–36000|Global Y-axis Rotation (x100)
Output 3|-100–100|Up Vector Dot Product (x100)
Output 4|0–4|Current Zeep State

State values:
* 0 = normal
* 1 = soap
* 2 = off-road
* 3 = paraglider
* 4 = bulldozer

### Variant 2 – Drift angle and Local velocity

Output|Range|Signal
---|---|---
Output 1|0–36000|Drift Angle (x100)
Output 2|–|Local Velocity X (km/h) (x100)
Output 3|–|Local Velocity Y (km/h) (x100)
Output 4|–|Local Velocity Z (km/h) (x100)

### Variant 3 – Global velocity and Compass

Output|Range|Signal
---|---|---
Output 1|–|Global Velocity X (km/h) (x100)
Output 2|–|Global Velocity Y (km/h) (x100)
Output 3|–|Global Velocity Z (km/h) (x100)
Output 4|0–36000|Global Velocity Compass Direction (x100)

### Variant 4 – Euler angles

Represents the direction the Zeep is facing as angles.

Output|Range|Signal
---|---|---
Output 1|-18000–18000|Euler Angle X (x100)
Output 2|0–36000|Euler Angle Y (x100)
Output 3|-18000–18000|Euler Angle Z (x100)

### Variant 5 – Lookat vector

Represents the direction the Zeep is facing as a normalized vector. Multiply the vector by a factor to position an object in front of the Zeep, applying any required translations.

Output|Range|Signal
---|---|---
Output 1|-10000–0000|Forward Lookat X (x10k)
Output 2|-10000–10000|Forward Lookat Y (x10k)
Output 3|-10000–10000|Forward Lookat Z (x10k)

## Block 2441 – Wheel Telemetry Logic Block (Advanced) :tabler-icon{name="wheel" class="inline-block size-6"}

Outputs telemetry for each wheel on the selected player's Zeep. Select a variant in the block properties.

Output|Wheel
---|---
Output 1|All wheels combined
Output 2|Any wheel combined
Output 3|Front left wheel
Output 4|Front right wheel
Output 5|Back left wheel
Output 6|Back right wheel

Variant|Description
---|---
Variant 1|Wheel state: 0 = airborne, 1 = grounded, 2 = destroyed or missing. All is 1 when every wheel is grounded; otherwise it is 0. Any is 1 when no wheel is airborne.
Variant 2|Wheel slip state as a Boolean value.
Variant 3|ID of the material each wheel is touching. A value of -1 means the wheel is not grounded. All and Any are unused and output 0.
Variant 4|ID of the physics material each wheel is touching. A value of -1 means the wheel is not grounded. All and Any are unused and output 0.

ID|Physic material
---|---
0|Tarmac
1|Grass
2|Sand
3|Mud
4|Soap
5|Wood
6|Ice 0.05
7|Ice 0.10
8|Ice 0.15

## Block 2442 – Distance Sensor Logic Block (Advanced) :tabler-icon{name="dimensions" class="inline-block size-6"}

Measures the distance between the selected player's Zeep and the block gizmo. Set the Distance Coordinate System block property to use global rather than local axes. Output values are multiplied by 10k.

Output|Signal
---|---
Output 1|Direct distance
Output 2|Axis X distance
Output 3|Axis Y distance
Output 4|Axis Z distance

> Illustration of Distance Sensor coming soon.
