---
title: Signal manipulators
description: Blocks that transform, delay, or route signals.
editPath: wiki/level-editor/v18-logic/signal-manipulators.md
---

Signal manipulators route, delay, or transform signals.

## Block 2419 – Transistor Logic Block :tabler-icon{name="logic-transistor" class="inline-block size-6"}

Transmits the source signal when the gate signal is non-zero.

Port|Name|Usage
---|---|---
Input 1|Source|Signal to transmit.
Input 2|Gate|Controls whether the source signal is transmitted.
Output 3|Drain|Source signal when Gate is non-zero.

> Illustration of Transistor coming soon.

## Block 2425 – Random Logic Block 🎲 :tabler-icon{name="dice-6" class="inline-block size-6"}

Generates a random value between the configured minimum and maximum when triggered. Set the limits in the block properties.

Port|Name|Usage
---|---|---
Input 1|T|Generates a value on a rising edge (0 to 1).
Input 2|Max|Overrides the maximum value when non-zero.
Output 3|R|Generated value. Updates on each trigger.

::content-alert{type="important" title="Value range"}
The output is random. Ensure the configured minimum is lower than the maximum, including when Input 2 overrides the maximum.
::

> Illustration of Random coming soon.

## Block 2428 – Delay Logic Block :tabler-icon{name="player-pause" class="inline-block size-6"}

Delays the input signal by the configured number of ticks.

Port|Name|Usage
---|---|---
Input 1|I|Signal to delay.
Output 2|O|The delayed signal.

> Illustration of Delay coming soon.

## Block 2436 – Multiplexer Logic Block :tabler-icon{name="logic-multiplexer" class="inline-block size-6"}

Routes one of its input signals to the output.

Port|Name|Usage
---|---|---
Input 1|I1|Signal 1.
Input 2|I2|Signal 2.
Input 3|I3|Signal 3.
Input 4|I4|Signal 4.
Input 5|S|Selects input 1 to 4.
Output 6|R|Signal from the selected input, or 0 if the selector is invalid.

> Illustration of Multiplexer coming soon.

### Examples

* Route a signal to a specific part of the circuit.
* Write to one of several memory blocks.

## Block 2437 – Demultiplexer Logic Block :tabler-icon{name="logic-demultiplexer" class="inline-block size-6"}

Routes the input signal to the selected output.

Port|Name|Usage
---|---|---
Output 1|O1|Input signal when selected.
Output 2|O2|Input signal when selected.
Output 3|O3|Input signal when selected.
Output 4|O4|Input signal when selected.
Input 5|S|Selects output 1 to 4.
Input 6|I|Signal to route.

> Illustration of Demultiplexer coming soon.

### Examples

* Select a specific memory block from a set.
* Replace a sequence of equality checks.

## Block 2439 – Pulse Generator Logic Block :tabler-icon{name="logic-pulse" class="inline-block size-6"}

Converts changes in the input signal into one-tick pulses. The block configuration determines which changes produce a pulse.

Behaviors:
* `rise`: On a transition from 0 to 1.
* `fall`: On a transition from 1 to 0.
* `anyrise`: When the value increases.
* `anyfall`: When the value decreases.
* `increment`: When the value increases by 1.
* `decrement`: When the value decreases by 1.

> Illustration of Pulse Generator coming soon.
