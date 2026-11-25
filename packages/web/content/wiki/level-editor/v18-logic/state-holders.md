---
title: State holders
description: Blocks that store or track state between ticks.
editPath: wiki/level-editor/v18-logic/state-holders.md
---

State holders store values or track state between ticks.

## Block 2431 – Simple Memory Logic Block :tabler-icon{name="memory" class="inline-block size-6"}

Stores a value for later use. The block stores the input value when the write signal is 1.
Set the initial value in the block properties.

Port|Name|Usage
---|---|---
Input 1|New value|Value to store.
Input 2|Allow write|Stores the input value when the signal is 1.
Output 3|Value|Stored value.

::content-alert{type="notice" title="Timings"}
The block stores the new value before outputting the current value. When Allow Write is 1, the output therefore matches the input.
::

> Illustration of Simple Memory coming soon.

## Block 2432 – Cheese Memory Logic Block 🧀 :tabler-icon{name="memory45" class="inline-block size-6"}

Stores values like the Simple Memory Logic Block, but retains them across resets. The value resets only when the round starts.

> Illustration of Cheese Memory coming soon.

## Block 2433 – Resettable Ticker Logic Block :tabler-icon{name="logic-reset-ticker" class="inline-block size-6"}

Counts ticks from the most recent reset trigger. The count resets on a rising edge.

Port|Name|Usage
---|---|---
Input 1|R|Resets the stored count to 0 on a rising edge.
Output 2|T|Stored count.

> Illustration of Resettable Ticker coming soon.

## Block 2434 – Counter Logic Block :tabler-icon{name="logic-counter" class="inline-block size-6"}

Increments or decrements the stored value when the corresponding input receives a rising edge.

Block properties can set two thresholds that reset the value to zero:
* A minimum threshold, which must be negative.
* A maximum threshold, which must be positive.

Port|Name|Usage
---|---|---
Input 1|Increment|Increments the stored value by 1 on a rising edge.
Input 2|Decrement|Decrements the stored value by 1 on a rising edge.
Input 3|Reset|Resets the stored value to 0 on a rising edge.
Output 4|Value|Stored value.

> Illustration of Counter coming soon.

## Block 2435 – Toggle Latch Logic Block :tabler-icon{name="toggle-left" class="inline-block size-6"}

Toggles an internal state between 0 (inactive) and 1 (active) on a rising edge.
Set the initial state to active in the block properties.

> Illustration of Toggle Latch coming soon.

## Block 2444 – Timer Logic Block :tabler-icon{name="logic-timer" class="inline-block size-6"}

Counts down from the initial value by 1 on each tick. The block emits a pulse when the counter reaches zero.

Port|Name|Usage
---|---|---
Input 1|Initial|Initial counter value. A block property can override this input.
Input 2|Start|Loads the initial value into the counter on a rising edge.
Output 3|End|Pulse emitted when the counter reaches zero.

::content-alert{type="notice" title="Timings"}
The Start input is processed after the end pulse is generated.
::

::content-alert{type="important" title="Initial value"}
Negative initial values wrap around the integer range and prevent the timer from completing promptly. Use a positive initial value.
::

> Illustration of Timer coming soon.
