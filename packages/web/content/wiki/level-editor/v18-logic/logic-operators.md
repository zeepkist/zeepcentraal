---
title: Logic operators
description: Blocks that apply logical operations to signals.
editPath: wiki/level-editor/v18-logic/logic-operators.md
---

Logic operators convert signals to Boolean values and apply logical operations.

## Block 2418 – Digitizer Logic Block :tabler-icon{name="wave-square" class="inline-block size-6"}

Converts the input signal to a Boolean value. Positive, non-zero values become 1; all other values become 0.

Enable the Invert block property to invert the output signal.

> Illustration of Digitizer coming soon.

## Block 2420 – Logic Logic Block :tabler-icon{name="logic-logic" class="inline-block size-6"}

Performs a binary logic operation. Operand signals are converted to Boolean values in the same way as the Digitizer block.

Port|Symbol in expressions|Usage
---|---|---
Input 1|a|Left operand.
Input 2|b|Right operand.
Input 3|-|Operator override when non-zero.
Output 4|R|Operation result.

If Input 3 contains an invalid value, the output is 0. The table lists the available operations; the truth table follows.

Index | Name | Expression | One connected input | Result
--- | --- | --- | --- | ---
1 | AND | `a ∧ b` | `0` | 1 only when both inputs are true.
2 | OR | `a ∨ b` | `x` | 1 when either or both inputs are true.
3 | NAND | `¬(a ∧ b)` | `1` | 0 only when both inputs are true.
4 | NOR | `¬(a ∨ b)` | `¬x` | 1 only when both inputs are false.
5 | XOR | `a ⊕ b` | `x` | 1 when exactly one input is true.
6 | XNOR | `¬(a ⊕ b)` | `¬x` | 1 when both inputs have the same truth value.

::u-alert{title="" color="primary" variant="subtle" class="not-prose border" :ui='{ "description": "text-sm leading-6 text-toned" }'}
#description
a | b | AND | OR | NAND | NOR | XOR | XNOR
---|---|---|---|---|---|---|---
0 | 0 | 0 | 0 | 1 | 1 | 0 | 1
0 | 1 | 0 | 1 | 1 | 0 | 1 | 0
1 | 0 | 0 | 1 | 1 | 0 | 1 | 0
1 | 1 | 1 | 1 | 0 | 0 | 0 | 1
::
