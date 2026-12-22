## faces: Face turns
@row R U F L D B | Turn that face 90° clockwise, as if you were looking straight at it
@row R' | The same face, counterclockwise. Say “R prime”
@row R2 | Half a turn. The direction makes no difference
## slices: Slices
@row M | The middle slice between L and R. Turns like L
@row E | The middle slice between U and D. Turns like D
@row S | The middle slice between F and B. Turns like F
## wide: Wide moves and rotations
@row Rw | The R face together with the slice next to it. On a 3x3 also written `r`
@row Dw' | Works for every face, with ' and 2 as usual
@row x y z | Turn the whole cube like R, U or F
## big: Big cubes
@row r | On a 4x4 and a 5x5, only the slice next to R. Turns like R. On a 3x3 it is the same as `Rw`
@row 2R | The same slice, as the second layer from R. In Settings, “Slice notation” shows algs this way
@row Rw | R and r together. On a 5x5, `3Rw` turns three layers
@row 3R | On a 5x5, the third layer from R alone: the middle slice
@row u d f b l | The slices next to the other faces, in the same way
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
