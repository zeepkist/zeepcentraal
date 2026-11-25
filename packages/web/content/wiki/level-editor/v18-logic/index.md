---
title: V18 Logic
description: All about v18 logic.
editPath: wiki/level-editor/v18-logic/index.md
---

V18 Logic can be quite overwhelming. This series of pages aims to introduce each existing blocks. As there is a lot of blocks, they are classified by usage.

An official tutorial by the developer of Zeepkist is available on [YouTube](https://youtu.be/eGk0ySh8wvw)

## How logic in Zeepkist works

Logic works by connecting the logic blocks together and runs on the physic computation thread. To keep the system as simple as possible, the game does not support cyclic connections and works only on integers. These limitations provides challenges when working with coordinates and angles.

::content-info-grid
  ::content-info-card{icon="clock" title="90 Hz" description="Fixed rate of computations. Not affected by framerate."}
  ::
  ::content-info-card{icon="logic-port" title="Port" description="The internal name for the connection points on logic blocks."}
  ::
  ::content-info-card{icon="x" title="10k" description="Mainly used multiplier for output signal in telemetry. Allowing some precision from real numbers."}
  ::
  ::content-info-card{icon="divide" title="10k" description="Mainly used divider for input signal in movers. Allowing some precision from real numbers."}
  ::
  ::content-info-card{icon="angle" title="Degrees" description="Input and output blocks accept angles in degrees, with varying multipliers, 100 or 10k."}
  ::
  ::content-info-card{icon="math-sin" title="Radians" description="Trigonometry operations like sin and cos works with angles in radians, with a 10k multiplier."}
  ::
::

::content-alert{type="notice" title="Real numbers"}
Logic can only use integer for its signal value. However computations and coordinates need more precision or small numbers. Thus there is often a conversion between the value used internally and the value displayed in logic.<br>For example, if you want to put π in a block, you cannot write 1.14159265. You can instead just write, rounded, 11416 and put it as input of a Math logic block with sin operator for example. 
::
::content-alert{type="notice" title="57"}
This is the less precise value to use to convert between radians and degrees, if both have their decimal point on the same position. Use division fro degrees to radians and multiplication the other way.
::

## Rules

::content-info-grid
  ::content-info-card{title="No cycle" description="There can be no cycle in the computation graph."}
  ::
  ::content-info-card{title="Allowed cycle" description="The exception to the previous rule is when a delay block exists in the cycle."}
  ::
  ::content-info-card{title="One input" description="An input port can receive only one signal."}
  ::
  ::content-info-card{title="Output many" description="An output port can send its signal to many."}
  ::
  ::content-info-card{title="Input override" description="When an input override exists for a specific port, meaning the configured value is non-zero, the received signal is not used."}
  ::
  ::content-info-card{title="Setting override" description="Some settings like the math operator can be overrode by a designated input port signal. The override only apply if the value non-zero. It is recommended to comply with the expected value range."}
  ::
  ::content-info-card{title="Underflow & overflow" description="Since our integers are 64 bits, overflow or underflow can happen. Handling is operation dependant. It can be undefined behavior or clamped to limits."}
  ::
  ::content-info-card{title="Player selection" description="Some blocks allow selecting which player is affected. In online lobbies, you are always player 1. Player 2 to 4 only applies to split screen."}
  ::
::

## Coordinate systems

Some blocks provide coordinates to logic or take coordinates to do something. It can be confusing to understand what is
global and local coordinates. Below an interactive illustration to explain it in 2D only.

::content-alert{type="important" title="Reference point"}
Whereas local or global coordinates is activated, coordinates are always relative to the object's center point. The coordinate system only affect which axes are taken to compute values.
::

:logic-coordinate-systems

## Browse categories

::content-resource-grid
  ::content-resource-card{to="/wiki/level-editor/v18-logic/signal-generators" icon="wifi" title="Signal generators" description="Simple signal generators and the trigger block."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/utilities" icon="hammer" title="Utilities" description="Blocks providing quality of life."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/math-operators" icon="math-symbols" title="Math operators" description="Mathematical operations on signals."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/logic-operators" icon="logic-and" title="Logic operators" description="Logical operations on signals."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/signal-manipulators" icon="signal-manipulator" title="Signal manipulators" description="Other operations on signals."}
  ::
  ::content-resource-card{to="/wiki/level-editor/v18-logic/state-holders" icon="memory" title="State holders" description="Keeping or modifying internal signal."}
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
  ::content-info-card{title="2417" description="Toggler"}
  Action blocks
  ::
  ::content-resource-card{icon="wave-square" title="2418" description="Digitizer" to="/wiki/level-editor/v18-logic/logic-operators#block-2418-digitizer-logic-block"}
  ::
  ::content-resource-card{icon="logic-transistor" title="2419" description="Transistor" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2419-transistor-logic-block"}
  ::
  ::content-resource-card{icon="logic-logic" title="2420" description="Logic" to="/wiki/level-editor/v18-logic/logic-operators#block-2420-logic-logic-block"}
  ::
  ::content-resource-card{icon="dice-6" title="2425" description="Random" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2525-random-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2426" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-info-card{title="2427" description="Death"}
  Action blocks
  ::
  ::content-resource-card{icon="player-pause" title="2428" description="Delay" to="/wiki/level-editor/v18-logic/signal-manipulators#block-2428-delay-logic-block"}
  ::
  ::content-resource-card{icon="logic-ticker" title="2429" description="Ticker" to="/wiki/level-editor/v18-logic/signal-generators#block-2429-ticker-logic-block"}
  ::
  ::content-resource-card{icon="logic-date-time" title="2430" description="DateTime" to="/wiki/level-editor/v18-logic/signal-generators#block-2430-datetime-logic-block"}
  ::
  ::content-resource-card{icon="memory" title="2431" description="Simple Memory" to="/wiki/level-editor/v18-logic/state-holders#block-2431-simple-memory-logic-block"}
  ::
  ::content-resource-card{icon="memory45" title="2432" description="Cheese Memory" to="/wiki/level-editor/v18-logic/state-holders#block-2432-cheese-memory-logic-block"}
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
  ::content-info-card{title="2443" description="Parking"}
  Action blocks
  ::
  ::content-resource-card{icon="logic-timer" title="2444" description="Timer" to="/wiki/level-editor/v18-logic/state-holders#block-2444-timer-logic-block"}
  ::
  ::content-info-card{title="2446" description="Force"}
  Action blocks
  ::
  ::content-info-card{title="2448" description="Light"}
  Action blocks
  ::
  ::content-info-card{title="2449" description="Multiplier"}
  Action blocks
  ::
  ::content-info-card{title="2450" description="Changer"}
  Action blocks
  ::
  ::content-info-card{title="2451" description="Cannon"}
  Action blocks
  ::
  ::content-info-card{title="2452" description="Mover"}
  Object blocks
  ::
  ::content-resource-card{icon="logic-math-3" title="2453" description="Distance Sensor" to="/wiki/level-editor/v18-logic/math-operators#block-2453-math-logic-block-3-inputs"}
  ::
  ::content-info-card{title="2455" description="Rotator"}
  Object blocks
  ::
  ::content-info-card{title="2456" description="Advanced Mover"}
  Object blocks
  ::
  ::content-info-card{title="2457" description="Primitives Mover"}
  Object blocks
  ::
  ::content-info-card{title="2458" description="Advanced Primitives Mover"}
  Object blocks
  ::
  ::content-resource-card{icon="logic-passthrough" title="2505" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2506" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-passthrough" title="2507" description="Passthrough" to="/wiki/level-editor/v18-logic/utilities#block-2426-2505-2506-and-2507-passthrough-logic-block"}
  ::
  ::content-resource-card{icon="logic-display" title="2513" description="Signal Power Display" to="/wiki/level-editor/v18-logic/utilities#block-2415-and-2513-signal-power-display-logic-block"}
  ::
  ::content-info-card{title="2514" description="GUI"}
  Action blocks
  ::
::
