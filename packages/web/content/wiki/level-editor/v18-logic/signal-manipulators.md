---
title: Signal manipulators
description: Blocks modifying the signals in various form.
editPath: wiki/level-editor/v18-logic/signal-manipulators.md
---

## Block 2419 – Transistor Logic Block :tabler-icon{name="logic-transistor" class="inline-block size-6"}

Allows to transmit a signal if a control signal is active.

Port|Name|Usage
---|---|---
Input 1|Source|Receives the signal to transmit.
Input 2|Gate|Controls the transmission of the source signal.
Output 3|Drain|Emits the source signal when gate signal is non-zero.

:transistor-demo

## Block 2425 – Random Logic Block :tabler-icon{name="dice-6" class="inline-block size-6"}

On trigger, generates an new signal between configured min and max value. The limits are configured in block properties.

Port|Name|Usage
---|---|---
Input 1|T|Signal to trigger the generation on a pure rising edge (0 to 1).
Input 2|Max|Overrides the max value if non-zero.
Output 3|R|The generated value, changing on each trigger.

::content-alert{type="important" title=""}
For best experience, ensure minValue is always less than maxValue in block property or from signal.
::

:random-demo

## Block 2428 – Delay Logic Block :tabler-icon{name="player-pause" class="inline-block size-6"}

Delays the transmission of the received signal by the configured number of ticks.

Port|Name|Usage
---|---|---
Input 1|I|Signal to delay.
Output 2|O|The delayed signal.

> TODO: Simple demo

## Block 2436 – Multiplexer Logic Block :tabler-icon{name="logic-multiplexer" class="inline-block size-6"}

Allows to transmit the selected signal from one of its sources.

Port|Name|Usage
---|---|---
Input 1|I1|Signal 1.
Input 2|I2|Signal 2.
Input 3|I3|Signal 3.
Input 4|I4|Signal 4.
Input 5|S|Signal selector, to select input 1 to 4.
Output 6|R|The signal from the selected input or zero if invalid.

> TODO: Simple demo

## Block 2437 – Demultiplexer Logic Block :tabler-icon{name="logic-demultiplexer" class="inline-block size-6"}

Allows to transmit the received signal to its selected output.

Port|Name|Usage
---|---|---
Output 1|O1|The received signal if the selector target this output.
Output 2|O2|The received signal if the selector target this output.
Output 3|O3|The received signal if the selector target this output.
Output 4|O4|The received signal if the selector target this output.
Input 5|S|Signal selector, to select output 1 to 4.
Input 6|I|The received signal.

> TODO: Simple demo

## Block 2439 – Pulse Generator Logic Block :tabler-icon{name="logic-pulse" class="inline-block size-6"}

Converts the received signal to a one tick pulse. The block configuration selects the input signal change detection behavior.

Behaviors:
* `rise`: Pulse only when changing from 0 to 1;
* `fall`: Pulse only when changing from 1 to 0;
* `anyrise`: Pulse only when changing to a greater value;
* `anyfall`: Pulse only when changing to a lesser value;
* `increment`: Pulse only when changing to a one unit greater value;
* `decrement`: Pulse only when changing to a one unit lesser value;

> TODO: Simple demo
