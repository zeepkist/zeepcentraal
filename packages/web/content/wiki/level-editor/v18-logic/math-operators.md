---
title: Math operators
description: Blocks modifying the signals using a mathematical operation.
editPath: wiki/level-editor/v18-logic/math-operators.md
---

## Block 2416 – Math Logic Block :tabler-icon{name="math-symbols" class="inline-block size-6"}

Provides binary and unary math operation on numbers. It is the main block for computations.

Port|Symbol in equations|Usage
---|---|---
Input 1|A|Left operand or sole operand for unary operations.
Input 2|B|Right operand, can be specified as static value in block property, with a non-zero value.
Input 3|-|Operator override when non-zero.
Output 4|R|Operation result.

If `Input 3` is not a valid value, the result is always zero. In the following table, the list of operations. You can find a demo for all operations after.

Index | Name | Equation | Semantics and limits
--- | --- | --- | ---
1 | Addition (`+`) | `A + B` | No explicit overflow guard.
2 | Subtraction (`−`) | `A − B` | No explicit overflow guard.
3 | Multiplication (`×`) | `A × B` | Overflow is clamped to the signed 64-bit limits.
4 | Division (`÷`) | `A / B` | B = 0 gives 0.
5 | Modulo (`%`) | `A % B` | B = 0 gives 0; the remainder follows A's sign.
6 | Less than (`<`) | `A < B` | Boolean result.
7 | Greater than (`>`) | `A > B` | Boolean result.
8 | Less than or equal (`≤`) | `A ≤ B` | Boolean result.
9 | Greater than or equal (`≥`) | `A ≥ B` | Boolean result.
10 | Equal (`==`) | `A = B` | Boolean result.
11 | Not equal (`!=`) | `A ≠ B` | Boolean result.
12 | Minimum (`Min`) | `min(A, B)` | Returns the smaller input.
13 | Maximum (`Max`) | `max(A, B)` | Returns the larger input.
14 | Power (`Pow`) | `A^B` | Invalid or infinite results give 0; finite overflow is clamped.
15 | Logarithm (`Log`) | `10k × log<B>(A)` | A ≤ 0 or B ≤ 0 gives 0; invalid or infinite results give 0; finite overflow is clamped.
16 | Absolute value (`Abs`) | `\|A\|` | The minimum signed 64-bit value cannot be represented as a positive result.
17 | Sign (`Sign`) | `sign(A)` | Returns −1, 0, or 1.
18 | Repeat (`Repeat`) | `repeat(A, B)` | B = 0 gives 0.
19 | PingPong (`PingPong`) | `pingpong(A, B)` | B = 0 gives 0. Equivalent to `sign(B) × (\|B\| − \|repeat(A, \|2B\|) − (\|B\|)\|`.
20 | Sine (`Sin`) | `10k × sin(A / 10k)` | A is an angle in radians scaled by 10k.
21 | Cosine (`Cos`) | `10k × cos(A / 10k)` | A is an angle in radians scaled by 10k.
22 | Tangent (`Tan`) | `10k × tan(A / 10k)` | A is an angle in radians scaled by 10k; non-finite results give 0.
23 | Arcsine (`Asin`) | `10k × asin(A / 10k)` | A must be in [−10000, 10000], otherwise output is 0; the result is an angle in radians scaled by 10k.
24 | Arccosine (`Acos`) | `10k × acos(A / 10k)` | A must be in [−10000, 10000], otherwise output is 0; the result is an angle in radians scaled by 10k.
25 | Arctangent (`Atan`) | `10k × atan(A / 10k)` | The result is an angle in radians scaled by 10k.
26 | Two-argument arctangent (`Atan2`) | `10k × atan2(A / 10k, B / 10k)` | A is the y argument and B is the x argument; the result is an angle in radians scaled by 10k.
27 | Square root (`Sqrt`) | `10k × √(A / 10k)` | A < 0 gives 0; B is unused.
28 | Scaled division (`÷ ×10000`) | `10k × A ÷ B` | B = 0 gives 0.
29 | Scaled logarithm (`Log'`) | `10k × log<B / 10k>(A / 10k)` | A ≤ 0 or B ≤ 0 gives 0; invalid or infinite results give 0; finite overflow is clamped.

:math-demo

## Block 2453 – Math Logic Block (3 Inputs) :tabler-icon{name="logic-math-3" class="inline-block size-6"}

Provides 3-operands operation on numbers. It is an advanced block. The main operations currently available are interpolations.

Port|Symbol in equations|Usage
---|---|---
Input 1|A|First operand, can be specified as static value in block property, with a non-zero value.
Input 2|B|Second operand, can be specified as static value in block property, with a non-zero value.
Input 3|C|Third operand, can be specified as static value in block property, with a non-zero value.
Input 4|-|Operator override when non-zero.
Output 5|R|Operation result.

If `Input 4` is not a valid value, the result is always zero. In the following table, the list of operations. You can find a demo for all operations after.

Index | Name | First | Second | Third | Equation
--- | --- | --- | --- | --- | ---
1 | LERP | Start | End | Time (0-10000) | `A + (B − A) × clamp(t / 10k, 0, 1)`
2 | Smooth LERP | Start | End | Time (0-10000) | `A + (B − A) × clamp(c(t / 10k), 0, 1)`<br/>`c(t) = 3t² − 2t³`

`clamp` is the operation too limit the first value between the second and third values.

::content-alert{type="notice" title="Smooth LERP"}
It is recommended to use Smooth LERP instead of LERP when moving a platform under the zeepkist when the movement is not in the zeepkist forward direction to prevent bounces.
::

:math3-demo
