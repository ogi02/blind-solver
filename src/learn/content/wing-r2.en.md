## idea: How it works
On a 4x4 and a 5x5, every edge has two **wings**, one on each side. There are 24 of them. r2 solves them like M2 solves the edges of a 3x3: one piece at a time, with a setup, a swap and the undoing. The swap is a single move:
`r2`
The **buffer** is DFr, the wing at DF on the R side. `r2` swaps it with UBr, the **helper**. To solve a piece, bring the place where it belongs to UBr, do `r2`, and undo what you did.
---
`r2` also swaps UFr and DBr, and turns the centers between them. The next `r2` swaps them back. So after an even number of targets the r slice is as it was, and after an odd number it is half turned.
The corners, the centers and, on a 5x5, the middle edges stay as they are after every pair of targets. On a big cube the wings come after the centers.
> This lesson assumes that you know M2 for the edges of a 3x3. The setups, the memorizing and the special targets work almost the same way here. Every algorithm also works on a 5x5.
## letters: Letters, buffer and helper
A wing cannot be flipped in its place: each piece fits only one way. So every wing has just one letter, on the sticker that is second when you go clockwise around a face. {A} is UBr, the wing at UB on the R side, with its letter on the U face. {C} is UFl, at UF on the L side.
@letters 5
---
The buffer is DFr: {U}. You never go to it, so there are 23 targets. On a 5x5 it is the wing next to the DF middle edge, on the R side, not the middle edge itself.
The helper is UBr: {A}. It needs no setup. Just do `r2`.
{I} (UFr) and {S} (DBr) are special, because they are in the r slice themselves. The chapter about them comes after the setups.
## notation: Moves on big cubes
On a 4x4 and a 5x5, a lowercase letter turns only the slice next to that face, not the face itself:
@row r | The slice next to R. Turns like R
@row l u d | The slices next to L, U and D
@row f b | The same for F and B
---
Setups for r2 use the faces and these slices, but never `r`: it would move the buffer and the helper. More on this is on the Notation page.
## setups: Setup moves
A setup brings the target to {A}, at UBr. The other three wings of the r slice, UFr, DBr and the buffer DFr, must be in their places when you do the `r2`, and so must the centers. Take {J} (FRd), with the setup `U R U'`:
- `U` turns the place UBr to the right side.
- `R` brings the target there.
- `U'` turns it back to UBr.
@case J | U R U' | r2
Then do `r2`, and undo with `U R' U'`. Many places work in the same way:
- {E}, {F}, {G}, {J}, {L}, {M}, {O}, {P}, {R}, {T}, {V} and {X} need three moves, the same as in M2. {L} (FLu) needs `U' L' U`, and {M} (RUb) needs `B' R B`.
- {B}, {D}, {H} and {N} need four, such as `R U R' U'` for {B}.
- {C}, {Q} and {W}, at UFl, UBl and DBl, are in the l slice and need five, such as `U b2 R2 b2 U'` for {C}.
- {K} (DFl) needs six: `l2` brings it to UBl, and then it is the setup of {Q}: `l2 B U' L B' U`.
---
All setups are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say what happens while you practice: out, in, back, r2. In the undoing it is the same backwards.
## special: I and S
UFr and DBr are in the r slice themselves. A setup would take them out of it, and `r2` would then swap the wrong pieces. So they have algorithms of their own, with no extra `r2` after them: it is already part of the algorithm.
@case I | | [U': [R' F' R, b']] r2
@case S | | r2 [U': [b', R' F' R]]
The algorithm of {I} is a commutator, which moves three wings and nothing else, and then an `r2`. The algorithm of {S} is the same backwards. Like every other target, each of them leaves the r slice half turned.
---
After the first target of a pair the r slice is half turned: the place UFr is at DBr, and DBr is at UFr. So if one of them is the **second** target of a pair, use the algorithm of the other one:
- {I} and {S} change places.
For {JI}, solve {J} and then do the algorithm of {S}. For {IJ}, do the algorithm of {I} as usual. The other 21 targets are not affected.
> "Second" means the second letter of a pair in your memo, also when a new cycle has started in between.
@solve F' R' F r' F' R F r U' D R' D' r2 D R D' r2 U | JBMI
In this example, {MI} needs the algorithm of {S} for its {I}.
## tracing: Memorizing
Hold the cube with white on top and green in front. Every wing is a piece of its own, with its two colours in a fixed order, so the piece in a place always tells you where it belongs. Scramble a 4x4 like this, and follow along:
@trace U B' R2 B r2 B' R2 B r2 U' D L2 D' r' D L2 D' r F L' D2 L d' L' D2 L d L' F' r' F L F' r | GIRVSEDP
> The example scrambles start from a solved cube and move only the wings, as if the centers were already solved. That is why they are long.
- Look at the D sticker of the buffer DFr. It is orange, and the other side is yellow. Of the two yellow and orange places, only LDb has its letter on the orange L face: {G}.
- At {G} is a green sticker, with white on the other side. Of the two white and green places, only FUr has its letter on the green F face: {I}.
- Go on in the same way until you find the yellow and green piece of the buffer.
You then have {GIRVSEDP}, in pairs {GI}, {RV}, {SE}, {DP}. When you solve, look out for {I} and {S}. In {GI} the {I} comes second, so do the algorithm of {S}. In {SE} the {S} comes first, so do its own algorithm.
> With "Show adjusted letters" in Settings, the examples also show the letters as you solve them, with the changed ones marked. In an example with a picture, they come at the last step.
---
Check with open eyes first, and always look after two targets. Then the r slice is as before, and two more wings are solved.
## breaks: Cycle breaks
If the buffer piece turns up too early, the cycle ends. If some wings are still wrong, go to one of them and trace on until you come back to it. If UBr is not solved, take {A}: it costs only one move.
@trace D R' D' r2 D R D' r2 B' R' B r2 B' R B r2 F' R b2 R' F R b2 R' | GPAOJA
The first cycle is {GP}. Then the buffer piece is home, but {A} is wrong. Go on with {A}, and trace until a piece belongs at {A} again: {AOJA}. Pairs do not care about cycles: the pairs are {GP}, {AO}, {JA}.
## parity: Parity
If the number of targets is odd, the last one has no partner, and the r slice stays half turned. If you turned it back with `r2`, the buffer DFr and UBr would still be swapped. This is the **parity** of the wings, and it happens in half of all solves.
Right after the last target, do this algorithm:
`r' U2 r U2 r' U2 x r U2 r U2 r U2 r2 U2 x' r' U2`
It turns the r slice back and swaps DFr and UBr, so all wings are solved. Do not add another `r2` before it.
@solve U2 r F2 r2 F2 r' F2 r' F2 r' U2 r U2 r' U2 r B U B' U' r2 U B U' B' D' L d2 L' D L d2 L' | JXN
The memo is {JXN}, three letters. Solve {JX} and {N}, and then do the parity algorithm.
---
The algorithm moves no corners and, on a 5x5, no middle edges. It turns the centers of the r slice back, and swaps a few white centers on the U face among themselves, which you cannot see. So the x-centers and +-centers stay solved, as their lessons say.
## solve: A whole solve
On a 4x4 the centers come first, then the wings and the corners. On a 5x5 the +-centers, the x-centers, the wings, the middle edges and the corners, as set in Settings.
@solve U2 r F2 r2 F2 r' F2 r' F2 r' U2 r U2 r' U2 r B d2 L2 d2 B' r2 B d2 L2 d2 B' F' L U L' u2 L U' L' u2 F R' F' R b R' F R b' F' R' D2 R u R' D2 R u' F U' B' R2 B r2 B' R2 B r2 U R L D' L' u L D L' u' R' U' F L F' r' F L' F' r U | QEOLBPGTVMHJW
- Memorize the wings. Count the letters: here there are 13, so the parity algorithm comes at the end.
- Go through the pairs once more, and notice where {I} or {S} comes second. Then put on the blindfold.
- Solve the wings pair by pair, the last target alone, and then the parity algorithm.
---
If the r slice is half turned at the end, you did one target too many or too few, or forgot the parity algorithm. If exactly three wings are wrong, you probably forgot to swap an {I} or {S} that was the second of its pair.
Begin with eyes open, and check after every pair: the r slice is then as before.
## tip-comms: Commutators
The algorithm of {I} contains a wing commutator: three wings change places, and nothing else moves. One commutator can also do a whole pair, without any `r2`:
- {IA}: `[U': [R' F' R, b']]`
- {AI}: `[U': [b', R' F' R]]`
These are the algorithms of {I} and {S} without their `r2`, because {A} is just an `r2`. Commutators for every pair of wings are a method of their own, 3-style, with their own lesson later. Until then they are a good way to learn how wings move.
## tip-memo: Swap while you memorize
You can also write the other letter down right away: whenever {I} or {S} comes second, memorize the other one. For {JI} you remember {JS}. Then every letter means just one algorithm. Choose one way and stay with it.
## tip-breaks: Good cycle breaks
Start a new cycle at {A} if you can. Otherwise take a place with a short setup, such as {J}, {L}, {R} or {T}, rather than {K}.
## tip-5x5: On a 5x5
Every algorithm in this lesson works on a 5x5 too, with `r`, `l`, `u` and the other slices as the second layer. The middle edges are not wings: they come later, with M2, and the M of the M2 algorithms is then the middle slice.
## tip-algs: The parity algorithm without rotations
This does exactly the same as the parity algorithm, with `F2` in place of the `U2` turns between `x` and `x'`:
`r' U2 r U2 r' U2 r F2 r F2 r F2 r2 F2 r' U2`
