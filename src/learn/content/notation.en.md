## faces: Face turns (3x3 and bigger)
The arrows show the clockwise turn. `R'` goes the other way and `R2` is half a turn, as with every move.
@face R | The right face, clockwise
@face U | The top face, clockwise
@face F | The front face, clockwise
@face L | The left face, clockwise
@face D | The bottom face, clockwise
@face B | The back face, clockwise
## slices: Slices (3x3)
@move 3 M | The middle slice between L and R. Turns like `L`
@move 3 E | The middle slice between U and D. Turns like `D`
@move 3 S | The middle slice between F and B. Turns like `F`
## wide: Wide moves (3x3)
@move 3 Rw | The R face and the slice next to it. Turns like `R`. On a 3x3 also written `r`
## rotations: Rotations (3x3 and bigger)
@move 3 x | The whole cube. Turns like `R`
@move 3 y | The whole cube. Turns like `U`
@move 3 z | The whole cube. Turns like `F`
## big: Big cubes (5x5)
@move 5 r | Only the slice next to R. Turns like `R`
@move 5 Rw | The R face and the slice next to it. Turns like `R`
@move 5 3R | Only the third layer from R. Turns like `R`: the same layer as `M`, the other way
@move 5 3Rw | The three layers nearest to R. Turns like `R`
> On a 3x3, `r` is not a single slice: there it means `Rw`.
- Wide moves and single slices work the same way from the other faces: `Uw`, `f` (`2F`), `3L`
- On a 4x4, `r` and `Rw` turn the same layers as on a 5x5
- On a 5x5, `M`, `E` and `S` turn only the middle layer. A 4x4 has no middle layer, so it has none of them
- “Slice notation” in Settings chooses between `r` and `2R` in the algorithms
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
