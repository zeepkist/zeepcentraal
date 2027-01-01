---
title: Objects
description: Blocks that control attached objects.
editPath: wiki/level-editor/v18-logic/objects.md
---

Object blocks control the movement or rotation of an attached object.

::content-alert{type="important" title="Block properties"}
Select the object before choosing its paint. Changing the object resets the selected paint.
::

### Block 2452 – Dynamic Mover Logic Block :tabler-icon{name="logic-mover" class="inline-block size-6"}

Moves a selected object between its start and target locations along a straight line at a configurable speed. At either endpoint, the corresponding input can start movement toward the other endpoint. While the object is moving, only the reverse input can change its direction.

Block properties provide scale settings for the selected object.

Port|Name|Usage
---|---|---
Input 1|M|Starts movement toward the target on a rising edge when the object is at the start.
Input 2|R|Starts movement toward the start on a rising edge when the object is at the target.
Output 3|T|Emits a one-tick pulse when the object reaches the target.
Output 4|S|Emits a one-tick pulse when the object reaches the start.
Output 5|P|Emits a one-tick pulse when a Zeep anchors to the object while no other Zeep is anchored.
Input 6|I|Changes direction on a rising edge while the object is moving.

In split-screen, Output 5 can emit another pulse only after all Zeeps have detached from the object.

> Illustration of Dynamic Mover coming soon.

#### Available moving objects

Index | Name | Indicator | Material group
--- | --- | --- | ---
1 | Platform 1x1 | Anchor | Group 01, 1 to 64
2 | Platform 1x2 | Anchor | Group 01, 1 to 64
3 | Platform 1x3 | Anchor | Group 01, 1 to 64
4 | Platform 2x2 | Anchor | Group 01, 1 to 64
5 | Platform 1x1 | - | Group 01, 1 to 64
6 | Platform 1x2 | - | Group 01, 1 to 64
7 | Platform 1x3 | - | Group 01, 1 to 64
8 | Platform 2x2 | - | Group 01, 1 to 64
9 | Gondola | Anchor | Group 02, 1 to 14
10 | Frikandel | - | Group 03, 1 to 10
11 | Sticky Frikandel | Anchor | Group 03, 1 to 10
12 | Deadly Frikandel | Deadly | Group 03, 1 to 10
13 | Tube | - | Group 04, 1 to 102
14 | Airship | - | Group 05, 1 to 20
15 | Airship | Anchor | Group 05, 1 to 20
16 | Airship | - | Group 05, 1 to 20
17 | Airship | Anchor | Group 05, 1 to 20
18 | Hot Air Balloon | Anchor | Group 06, 1 to 30
19 | Portcullis | Deadly | Group 07, 1 to 50
20 | Cute Bug | Anchor | Group 08, 1 to 32
21 | Gecko | Anchor | Group 09, 1 to 32
22 | Frog | Anchor | Group 10, 1 to 32
23 | Ghost | Deadly | Group 11, 1 to 76
24 | Spectator 1 | - | Group 12, 1 to 40
25 | Spectator 2 | - | Group 12, 1 to 40
26 | Spectator 3 | - | Group 12, 1 to 40
27 | Spectator 4 | - | Group 12, 1 to 40
28 | Spectator 5 | - | Group 12, 1 to 40
29 | Spectator 6 | - | Group 12, 1 to 40
30 | Cactus 1 | Deadly | Group 13, 1 to 40
31 | Cactus 2 | Deadly | Group 13, 1 to 40
32 | Cactus 3 | Deadly | Group 13, 1 to 40

`Deadly` objects kill the player on contact. `Anchor` objects let the player attach to and follow them, as on a monorail.

### Block 2455 – Dynamic Rotator Logic Block :tabler-icon{name="logic-rotator" class="inline-block size-6"}

Rotates a selected object around its rotation axis, often the Y axis. Rotation can continue continuously or stop at a target angle.

Block properties provide scale settings and an initial rotation offset.

Port|Name|Usage
---|---|---
Input 1|S|Rotation speed in degrees per second, divided by 10k.
Input 2|M|When 1, rotates toward the target angle and stops there. When 0, restarts continuous rotation.
Input 3|T|Target angle in degrees, divided by 10k.
Output 4|C|Emits a one-tick pulse when the object reaches the target angle with M = 1.
Output 5|A|Current angle in degrees, rounded down and multiplied by 10k.

::content-alert{type="notice" title="Initial movement and reset"}
Set the speed to 0 to keep the rotator still at the start. Set the speed when rotation should begin.
To stop at an angle, set Input 2 to 1 and provide the target angle. The speed does not need to be reset to 0 after the rotator reaches the target. Set Input 2 to 0 to resume continuous rotation; set it to 1 again to stop at a later target.
::

> Illustration of Dynamic Rotator coming soon.

#### Available rotating objects

Index | Name | Indicator | Material group
--- | --- | --- | ---
1 | Rotator 1 | - | Group 14, 1 to 95
2 | Rotator 2 | - | Group 14, 1 to 95
3 | Rotator 3 | - | Group 14, 1 to 95
4 | Rotator 4 | - | Group 14, 1 to 95
5 | Rotator 5 | - | Group 14, 1 to 95
6 | Rotator 6 | - | Group 14, 1 to 95
7 | Rotator 7 | - | Group 14, 1 to 95
8 | Rotator 8 | - | Group 14, 1 to 95
9 | Rotator 9 | - | Group 14, 1 to 95
10 | Rotator 10 | - | Group 14, 1 to 95
11 | Rotator 11 | - | Group 14, 1 to 95
12 | Rotator 12 | - | Group 14, 1 to 95
13 | Rotator Platform | Anchor | Group 14, 1 to 95
14 | Satellite Dish | - | Group 15, 1 to 48
15 | Sawblade | Deadly | Group 16, 1 to 64
16 | Windmill 1 | - | Group 17, 1 to 67
17 | Windmill 2 | - | Group 18, 1 to 64
18 | Windmill 3 | - | Group 19, 1 to 64
19 | Windmill 4 | - | Group 20, 1 to 26
20 | Windmill 5 | - | Group 20, 1 to 26
21 | Gear 0.5 | - | Group 21, 1 to 52
22 | Gear 0.75 | - | Group 21, 1 to 52
23 | Gear 1 | - | Group 21, 1 to 52
24 | Gear 1.5 | - | Group 21, 1 to 52
25 | Deadly Hammer | Deadly | Group 22, 1 to 64
26 | Hammer | - | Group 22, 1 to 64
27 | Hammer Paddles 1 | - | Group 23, 1 to 60
28 | Hammer Paddles 2 | - | Group 23, 1 to 60
29 | Hammer Paddles 3 | - | Group 23, 1 to 60
30 | Hammer Paddles 4 | - | Group 23, 1 to 60
31 | Paddles 1 | - | Group 24, 1 to 60
32 | Paddles 2 | - | Group 24, 1 to 60
33 | Paddles 3 | - | Group 24, 1 to 60
34 | Paddles 4 | - | Group 24, 1 to 60
35 | Rotating Platform 1x1 C | - | Group 01, 1 to 64
36 | Rotating Platform 1x1 E | - | Group 01, 1 to 64
37 | Rotating Platform 1x2 CL | - | Group 01, 1 to 64
38 | Rotating Platform 1x2 CS | - | Group 01, 1 to 64
39 | Rotating Platform 1x2 EL | - | Group 01, 1 to 64
40 | Rotating Platform 1x2 ES | - | Group 01, 1 to 64
41 | Rotating Platform 1x3 CL | - | Group 01, 1 to 64
42 | Rotating Platform 1x3 CS | - | Group 01, 1 to 64
43 | Rotating Platform 1x3 EL | - | Group 01, 1 to 64
44 | Rotating Platform 1x3 ES | - | Group 01, 1 to 64
45 | Rotating Platform 2x2 C | - | Group 01, 1 to 64
46 | Rotating Platform 2x2 E | - | Group 01, 1 to 64
47 | Tube | - | Group 04, 1 to 102
48 | Frikandel | - | Group 03, 1 to 10
49 | Sticky Frikandel | Anchor | Group 03, 1 to 10
50 | Deadly Frikandel | Deadly | Group 03, 1 to 10

`Deadly` objects kill the player on contact. `Anchor` objects let the player attach to and follow them, as on a monorail.

### Block 2456 – Dynamic Mover Logic Block (Advanced) :tabler-icon{name="logic-mover-a" class="inline-block size-6"}

Controls the position and rotation of a selected object. Input values are interpreted using the configured coordinate system.

Block properties provide scale settings for the selected object.

Port|Name|Usage
---|---|---
Input 1|X|Relative position along the X axis from the block center.
Input 2|Y|Relative position along the Y axis from the block center.
Input 3|Z|Relative position along the Z axis from the block center.
Input 4|RX|Rotation around the X axis.
Input 5|RY|Rotation around the Y axis.
Input 6|RZ|Rotation around the Z axis.

All signals are divided by 10k to obtain the real value. Angles are in degrees.

::content-alert{type="notice" title="Animation"}
Use this mover variant to create custom animations.
::

#### Available moving objects

Same as [Dynamic Mover Logic Block](#available-moving-objects).

### Block 2457 – Dynamic Mover Logic Block (Primitives) :tabler-icon{name="logic-mover-p" class="inline-block size-6"}

Moves a selected object in the same way as the [Dynamic Mover Logic Block](#block-2452-dynamic-mover-logic-block), but uses a different set of objects.

#### Available primitive objects

Index | Name | Shape | Material group
--- | --- | --- | ---
1 | Primitive 1 | Cube | Group 25, 1 to 124
2 | Primitive 2 | Square pyramid | Group 25, 1 to 124
3 | Primitive 3 | Triangular prism | Group 25, 1 to 124
4 | Primitive 4 | Icosagon (Dice 20) | Group 25, 1 to 124
5 | Primitive 5 | Octacontagon (Dice 80) | Group 25, 1 to 124
6 | Primitive 6 | Averaged sphere | Group 25, 1 to 124
7 | Primitive 7 | Sphere | Group 25, 1 to 124
8 | Primitive 8 | Half-sphere | Group 25, 1 to 124
9 | Primitive 9 | Quarter-sphere | Group 25, 1 to 124
10 | Primitive 10 | Cylinder | Group 25, 1 to 124
11 | Primitive 11 | Half-cylinder | Group 25, 1 to 124
12 | Primitive 12 | Quarter-cylinder | Group 25, 1 to 124
13 | Primitive 13 | Teapot | Group 25, 1 to 124
14 | Primitive 14 | Pill | Group 25, 1 to 124
15 | Primitive 15 | Small pill | Group 25, 1 to 124
16 | Primitive 16 | Cone | Group 25, 1 to 124
17 | Primitive 17 | Triangular pyramid | Group 25, 1 to 124
18 | Primitive 18 | Hexagonal pyramid | Group 25, 1 to 124
19 | Primitive 19 | Ring torus or donut | Group 25, 1 to 124
20 | Primitive 20 | Ring torus 2 | Group 25, 1 to 124
21 | Primitive 21 | Ring torus 3 | Group 25, 1 to 124
22 | Primitive 22 | Ring torus 4 | Group 25, 1 to 124
23 | Primitive 23 | Hollow half sphere | Group 25, 1 to 124
24 | Primitive 24 | Nut | Group 25, 1 to 124
25 | Primitive 25 | Screw | Group 25, 1 to 124
26 | Primitive 26 | Gear | Group 25, 1 to 124
27 | Primitive 27 | Rounded cube | Group 25, 1 to 124
28 | Primitive 28 | Rounded brick | Group 25, 1 to 124
29 | Primitive 29 | Rounded brick 2 | Group 25, 1 to 124
30 | Primitive 30 | Bevelled cube | Group 25, 1 to 124
31 | Primitive 31 | Bevelled brick | Group 25, 1 to 124
32 | Primitive 32 | Bevelled brick 2 | Group 25, 1 to 124
33 | Primitive 33 | Small rock | Group 25, 1 to 124
34 | Primitive 34 | Medium rock | Group 25, 1 to 124
35 | Primitive 35 | Oblong rock | Group 25, 1 to 124
36 | Primitive 36 | Big rock | Group 25, 1 to 124

### Block 2458 – Dynamic Mover Logic Block (Advanced) (Primitives) :tabler-icon{name="logic-mover-ap" class="inline-block size-6"}

Controls a selected object's position and rotation in the same way as the [Dynamic Mover Logic Block (Advanced)](#block-2456-dynamic-mover-logic-block-advanced), but uses a different set of objects.

#### Available primitive objects

Same as [Dynamic Mover Logic Block (Primitives)](#available-primitives-objects).
