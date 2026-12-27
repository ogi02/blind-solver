## idea: How it works
Corners work like the edges. One algorithm swaps the buffer with one other place, and setup moves bring every target there.
The buffer is UBL, with its sticker on the L face: {E}. The algorithm is a Y-perm without its first and last move:
`R U' R' U' R U R' F' R U R' U' R' F R`
It swaps UBL with DFR, sticker {E} with sticker {V}, which is on the D face. It also swaps the edges UB and UL, and a second Y-perm swaps them back.
Some tutorials start from {A} and swap it with {P}. The setups are then different.
> New to this? Do the lesson for edges first. It explains memorizing step by step.
## letters: Letters
A corner has three stickers, and so three letters. Each face again has four letters, clockwise from its top left corner: U has {ABCD}, L has {EFGH}, F has {IJKL}, R has {MNOP}, B has {QRST} and D has {UVWX}.
@letters 3 | flat
The buffer is {E}, with {A} and {R} on its sides. You never go to these three, so there are 21 targets.
Edges and corners use the same letters. That is no problem, because you memorize them apart.
## setups: Setup moves
A setup brings the target sticker to {V}. It must not move the buffer UBL or the edges UB and UL, so use only R, F and D.
- {C} (UFR) needs `F2 D`. So do `F2 D`, the Y-perm, and `D' F2`.
- {T} (BDR) needs `R`.
- {H} (LDB) needs `D' R`.
- {V} needs nothing.
You never need more than two moves. Try to find them on a solved cube first, and then compare with the Algorithms tab.
## tracing: Memorizing
This is the scramble from the lesson for edges, with white on top and green in front:
@trace R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | DPSHKILNXQ | IVXLJQ
- The L sticker of the buffer is green, and the piece also has white and orange. Green on the F face, between U and L: {I}.
- At {I} is a yellow sticker, with green and red. On the D face, between F and R: {V}.
- At {V} is a yellow sticker, with blue and orange. On the D face, between B and L: {X}.
Go on until the buffer piece turns up: {IVXLJQ}.
> Look at all three stickers. The one you follow tells you the face, and the other two tell you the corner. One more is not enough: green and white are on both UFL and UFR.
## breaks: Cycle breaks and twisted corners
If the buffer piece turns up too early, go to any unsolved corner and trace on until you come back to it. Write down the letter where you come back.
@trace B2 U L F L' D' B2 D2 F' D2 B' U' F' R' F R | ERLCK AWNXPVA | NDCTG HVH
The first cycle is {NDCTG}. The second starts at {H}, goes on to {V}, and comes back to {H}.
You may come back to another sticker of the same corner. Then that is the letter you write down.
A **twisted corner** is in its place, but turned. It is a cycle with two letters: any sticker of the corner, and then the letter where that sticker belongs. If you see at {C} the sticker that belongs to {J}, write {CJ}.
## parity: Parity
Each target takes one Y-perm, and each Y-perm swaps UB and UL. An odd number of corners always comes with an odd number of edges, so two corners and two edges are left.
@basic
Solve the edges, do the parity algorithm, then solve the corners:
`R U R' F' R U2 R' U2 R' F R U R U2 R' U'`
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOQEJSLHIN | FLMXNOK | parity
@advanced
Trace the corners first. If their number is odd, trace the edges as if UB and UL had changed places: {edge:A} becomes {edge:D}, {edge:Q} becomes {edge:E}, and the other way round. The last Y-perm then puts everything right.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOEJSLHIN | FLMXNOK
@end
## practice: Practice
Take a cube, and as many days as you like. Tick a stage when you are ready for the next one.
@stage cornersOpen | Corners, eyes open
Scramble the cube with a scramble that mixes only the corners. Trace them and write the memo down. Then solve them one letter at a time, looking at the cube.
> **Ready for the next stage when** all corners are solved, two scrambles in a row.
@stage cornersBlind | Corners, blindfolded
The same, but without paper. Turn the letter pairs into words, make a short story of them, put the blindfold on, and solve.
> **Ready for the next stage when** all corners are solved once, blindfolded.
## tip-twists: Two twisted corners
This algorithm turns UFR clockwise and UFL counterclockwise, and moves nothing else. It replaces four targets:
`R' D R D' R' D R U' R' D' R D R' D' R U`
For the other direction do it backwards:
`U' R' D R D' R' D R U R' D' R D R' D' R`
Bring other corners there with a setup, and leave both out of your memo.
## tip-cancel: Save moves
Setups that start with the same face often cancel out. After {W} you undo with `D`, and {H} starts with `D'`. The two cancel out.
## tip-breaks: Good cycle breaks
You may break into any unsolved corner. {V} needs no setup, and {G}, {J}, {M}, {T}, {U} and {W} need just one quarter turn.
## tip-next: What comes after OP
Orozco uses commutators, but only one letter at a time. It is a good step towards 3-style, and faster than OP. For edges, M2 is the usual next method. You can change one and keep the other.
