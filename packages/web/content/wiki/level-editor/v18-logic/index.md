---
title: V18 Logic
description: An introduction to V18 logic blocks.
editPath: wiki/level-editor/v18-logic/index.md
---

This guide describes the logic blocks available in V18 and groups them by function.

The developer of Zeepkist has published an [official tutorial on YouTube](https://youtu.be/eGk0ySh8wvw).

## How logic in Zeepkist works

Logic blocks process signals on the physics computation thread. Connections between blocks form a computation graph. Cycles are not supported unless a Delay block is part of the cycle. Signals use integers only. These constraints require additional conversions when working with coordinates and angles.

::content-info-grid
  ::content-info-card{icon="clock" title="90 Hz" description="Fixed computation rate, independent of frame rate."}
  ::
  ::content-info-card{icon="logic-port" title="Port" description="A connection point on a logic block."}
  ::
  ::content-info-card{icon="x" title="10k" description="A multiplier used by telemetry output signals to represent decimal precision."}
  ::
  ::content-info-card{icon="divide" title="10k" description="A divisor used by mover input signals to represent decimal precision."}
  ::
  ::content-info-card{icon="angle" title="Degrees" description="Input and output blocks use degrees, scaled by 100 or 10k."}
  ::
  ::content-info-card{icon="math-sin" title="Radians" description="Trigonometric operations such as sine and cosine use radians, scaled by 10k."}
  ::
::

::content-alert{type="notice" title="Real numbers"}
Signals are integers, but calculations and coordinates can require decimal precision or small values. Blocks therefore often convert between the stored signal and the value shown in the editor.<br>For example, represent π as 31416 (rounded) when using a Math block's Sin operator, which interprets the input as radians scaled by 10k.
::
::content-alert{type="notice" title="57"}
Use 57 as an approximate conversion factor between radians and degrees when both values use the same decimal scale. Divide degrees by 57 to convert to radians; multiply radians by 57 to convert to degrees.
::

## Rules

::content-info-grid
  ::content-info-card{title="No cycle" description="The computation graph cannot contain a cycle."}
  ::
  ::content-info-card{title="Allowed cycle" description="A cycle is allowed when it contains a Delay block."}
  ::
  ::content-info-card{title="One input" description="An input port can receive one signal."}
  ::
  ::content-info-card{title="Output many" description="An output port can send its signal to multiple input ports."}
  ::
  ::content-info-card{title="Input override" description="A non-zero value configured for an input port takes precedence over its connected signal."}
  ::
  ::content-info-card{title="Setting override" description="A designated input port can override some settings, such as the Math operator. The override applies only when the signal is non-zero. Use values within the documented range."}
  ::
  ::content-info-card{title="Underflow & overflow" description="Signals use 64-bit integers, so operations can overflow or underflow. Handling depends on the operation: results may be undefined or clamped to the limits."}
  ::
  ::content-info-card{title="Player selection" description="Some blocks let you select the affected player. In online lobbies, the local player is always Player 1. Player 2 to 4 apply only in split-screen."}
  ::
::

## Coordinate systems

Some blocks output coordinates, while others use coordinates to control objects. Global axes follow the level's orientation; local axes follow the object's orientation.

::content-alert{type="important" title="Reference point"}
Whether local or global coordinates are selected, coordinates are relative to the object's center point. The coordinate system determines which axes are used to calculate values.
::

> Illustration of coordinate systems coming soon.

## Browse categories

::content-resource-grid
  ::content-resource-card{to="/wiki/level-editor/v18-logic/signal-generators" icon="wifi" title="Signal generators" description="Give your circuits something to work with."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/utilities" icon="hammer" title="Utilities" description="Keep your circuits tidy and readable."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/math-operators" icon="math-symbols" title="Math operators" description="Make numbers do the heavy lifting."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/logic-operators" icon="logic-and" title="Logic operators" description="Make decisions one signal at a time."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/signal-manipulators" icon="signal-manipulator" title="Signal manipulators" description="Send signals where and when you need them."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/state-holders" icon="memory" title="State holders" description="Give your circuits a memory."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/actions" icon="settings" title="Actions" description="Let your logic affect the level and the ride."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/objects" icon="cube" title="Objects" description="Bring platforms and other objects to life."}
  ::
::

## All blocks

::content-info-grid{variant="small"}
  ::content-resource-card{icon="logic-trigger" title="2413" description="Trigger" to="/wiki/level-editor/v18-logic/signal-generators#block-2413-trigger-logic-block"}
  ::
  ::content-resource-card{icon="logic-generator" title="2414" description="Generator" to="/wiki/level-editor/v18-logic/signal-generators#block-2414-generator-logic-block"}
  ::
  ::content-resource-card{icon="logic-display" title="2415" description="Signal Power Display" to="/wiki/level-editor/v18-logic/utilities#block-2415-and-2513-signal-power-display-logic-block"}
  ::
  ::content-resource-card{icon="math-symbols" title="2416" description="Math" to="/wiki/level-editor/v18-logic/math-operators#block-2416-math-logic-block"}
  ::
  ::content-resource-card{icon="eye-off" title="2417" description="Toggler" to="/wiki/level-editor/v18-logic/actions#block-2417-toggler-logic-block"}
  ::
  ::content-resource-card{icon="wave-square" title="2418" description="Digitizer" to="/wiki/level-editor/v18-logic/logic-operators#block-2418-digitizer-logic-block"}
  ::
  ::content-resource-card{icon="logic-transistor" title="2419" description="Transistor" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2419-transistor-logic-block"}
  ::
  ::content-resource-card{icon="logic-logic" title="2420" description="Logic" to="/wiki/level-editor/v18-logic/logic-operators#block-2420-logic-logic-block"}
  ::
  ::content-resource-card{icon="dice-6" title="2425" description="Random 🎲" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2425-random-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2426" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="skull" title="2427" description="Death" to="/wiki/level-editor/v18-logic/actions#block-2427-death-logic-block"}
  ::
  ::content-resource-card{icon="player-pause" title="2428" description="Delay" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2428-delay-logic-block"}
  ::
  ::content-resource-card{icon="logic-ticker" title="2429" description="Ticker" to="/wiki/level-editor/v18-logic/signal-generators#block-2429-ticker-logic-block"}
  ::
  ::content-resource-card{icon="logic-date-time" title="2430" description="DateTime 🧀" to="/wiki/level-editor/v18-logic/signal-generators#block-2430-datetime-logic-block"}
  ::
  ::content-resource-card{icon="memory" title="2431" description="Simple Memory" to="/wiki/level-editor/v18-logic/state-holders#block-2431-simple-memory-logic-block"}
  ::
  ::content-resource-card{icon="memory45" title="2432" description="Cheese Memory 🧀" to="/wiki/level-editor/v18-logic/state-holders#block-2432-cheese-memory-logic-block"}
  ::
  ::content-resource-card{icon="logic-reset-ticker" title="2433" description="Resettable Ticker" to="/wiki/level-editor/v18-logic/state-holders#block-2433-resettable-ticker-logic-block"}
  ::
  ::content-resource-card{icon="logic-counter" title="2434" description="Counter" to="/wiki/level-editor/v18-logic/state-holders#block-2431-counter-logic-block"}
  ::
  ::content-resource-card{icon="toggle-left" title="2435" description="Toggle Latch" to="/wiki/level-editor/v18-logic/state-holders#block-2435-toggle-latch-logic-block"}
  ::
  ::content-resource-card{icon="logic-multiplexer" title="2436" description="Multiplexer" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2436-multiplexer-logic-block"}
  ::
  ::content-resource-card{icon="logic-demultiplexer" title="2437" description="Demultiplexer" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2437-demultiplexer-logic-block"}
  ::
  ::content-resource-card{icon="logic-player-input" title="2438" description="Player Input" to="/wiki/level-editor/v18-logic/signal-generators#block-2438-player-input-logic-block"}
  ::
  ::content-resource-card{icon="logic-pulse" title="2439" description="Pulse Generator" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2439-pulse-generator-logic-block"}
  ::
  ::content-resource-card{icon="ruler-measure" title="2440" description="Simple Telemetry" to="/wiki/level-editor/v18-logic/signal-generators#block-2440-simple-telemetry-logic-block"}
  ::
  ::content-resource-card{icon="wheel" title="2441" description="Wheel Telemetry" to="/wiki/level-editor/v18-logic/signal-generators#block-2441-wheel-telemetry-logic-block"}
  ::
  ::content-resource-card{icon="dimensions" title="2442" description="Distance Sensor" to="/wiki/level-editor/v18-logic/signal-generators#block-2442-distance-sensor-logic-block"}
  ::
  ::content-resource-card{icon="parking" title="2443" description="Parking" to="/wiki/level-editor/v18-logic/actions#block-2443-parking-logic-block"}
  ::
  ::content-resource-card{icon="logic-timer" title="2444" description="Timer" to="/wiki/level-editor/v18-logic/state-holders#block-2444-timer-logic-block"}
  ::
  ::content-resource-card{icon="logic-force" title="2446" description="Force Giver" to="/wiki/level-editor/v18-logic/actions#block-2446-force-giver-logic-block"}
  ::
  ::content-resource-card{icon="bulb" title="2448" description="Dynamic Light" to="/wiki/level-editor/v18-logic/actions#block-2448-dynamic-light-logic-block"}
  ::
  ::content-resource-card{icon="tool" title="2449" description="Property Multiplier" to="/wiki/level-editor/v18-logic/actions#block-2449-property-multiplier-logic-block-advanced"}
  ::
  ::content-resource-card{icon="refresh" title="2450" description="State Changer" to="/wiki/level-editor/v18-logic/actions#block-2450-state-changer-logic-block"}
  ::
  ::content-resource-card{icon="logic-cannon" title="2451" description="Physics Cannon" to="/wiki/level-editor/v18-logic/actions#block-2451-physics-cannon-logic-block"}
  ::
  ::content-resource-card{icon="logic-mover" title="2452" description="Dynamic Mover" to="/wiki/level-editor/v18-logic/objects#block-2452-dynamic-mover-logic-block"}
  ::
  ::content-resource-card{icon="logic-math-3" title="2453" description="Distance Sensor" to="/wiki/level-editor/v18-logic/math-operators#block-2453-math-logic-block-3-inputs"}
  ::
  ::content-resource-card{icon="logic-rotator" title="2455" description="Dynamic Rotator" to="/wiki/level-editor/v18-logic/objects#block-2455-dynamic-rotator-logic-block"}
  ::
  ::content-resource-card{icon="logic-mover-a" title="2456" description="Dynamic Mover Advanced" to="/wiki/level-editor/v18-logic/objects#block-2456-dynamic-mover-logic-block-advanced"}
  ::
  ::content-resource-card{icon="logic-mover-p" title="2457" description="Dynamic Mover Primitives" to="/wiki/level-editor/v18-logic/objects#block-2457-dynamic-mover-logic-block-primitives"}
  ::
  ::content-resource-card{icon="logic-mover-ap" title="2458" description="Dynamic Mover Advanced Primitives" to="/wiki/level-editor/v18-logic/objects#block-2458-dynamic-mover-logic-block-advanced-primitives"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2505" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2506" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2507" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-display" title="2513" description="Signal Power Display" to="/wiki/level-editor/v18-logic/utilities#block-2415-and-2513-signal-power-display-logic-block"}
  ::
  ::content-resource-card{icon="pencil" title="2514" description="GUI Writer" to="/wiki/level-editor/v18-logic/actions#block-2514-gui-writer-logic-block"}
  ::
::

## Glossary

Term|Definition
---|---
Block|A logic block placed in a level.
Signal|An integer value transmitted between logic block ports.
10k|Shorthand for the scaling factor 10000, used to represent decimal precision in integer signals.
Port|An input or output connection point on a logic block.
Tick|One logic computation step. Logic updates at a fixed rate of 90 ticks per second.
Rising edge|A signal transition from 0 to 1.
Falling edge|A signal transition from 1 to 0.
Block property|A setting configured directly on a logic block.
Override|A value or signal that takes precedence over a block property.
Zeep|The vehicle controlled by a player.
Player|The person controlling a Zeep, or the player slot assigned to them.
Local coordinates|Coordinates whose axes follow the object's orientation.
Global coordinates|Coordinates whose axes follow the level's orientation.
Unfair block 🧀|A logic block whose output depends on the current date and time, or whose stored state persists across resets.
