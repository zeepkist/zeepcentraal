---
title: Logic operators
description: Blocks modifying the signals using a logical operation.
editPath: wiki/level-editor/v18-logic/logic-operators.md
---

## Block 2418 – Digitizer Logic Block :tabler-icon{name="wave-square" class="inline-block size-6"}

Converts the input signal to boolean. Any non-zero positive value equals to true, otherwise false.

The output signal can be inverted if “Invert” block property is checked.

:digitizer-demo

## Block 2420 – Logic Logic Block :tabler-icon{name="logic-logic" class="inline-block size-6"}

Provides binary logic gate capability. You could make logic gates using transistor blocks, however,
it is shorter with this one. Operand signals are converted to boolean the same way as the digitizer block.

Port|Symbol in expressions|Usage
---|---|---
Input 1|a|Left operand.
Input 2|b|Right operand.
Input 3|-|Operator override when non-zero.
Output 4|R|Operation result.

If `Input 3` is not a valid value, the result is always zero. In the following table, the list of operations. You can find the result table after.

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
