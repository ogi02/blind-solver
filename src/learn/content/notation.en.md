## faces: Face turns
@row R U F L D B | Turn that face 90° clockwise, as if you were looking straight at it
@row R' | The same face, counterclockwise. Say "R prime"
@row R2 | Half a turn. The direction makes no difference
## slices: Slices
@row M | The middle slice between L and R. Turns like L
@row E | The middle slice between U and D. Turns like D
@row S | The middle slice between F and B. Turns like F
## wide: Wide moves and rotations
@row Rw | The R face together with the slice next to it. On a 3x3 also written `r`
@row Dw' | Works for every face, with ' and 2 as usual
@row x y z | Turn the whole cube like R, U or F
## brackets: Brackets
@row (R U)2 | Do everything in the brackets twice
@row [A: B] | A, then B, then undo A. A is called the setup
@row [A, B] | A, B, undo A, undo B. This is a commutator
@row [S: [A, B]] | Setup S, the commutator, undo S
> To undo moves, go through them backwards and turn each one the other way. `R U2 F'` is undone by `F U2 R'`.
## examples: Examples
@row [L': U2] | `L' U2 L`
@row [M', U2] | `M' U2 M U2`
@row [R: [U, M']] | `R U M' U' M R'`
