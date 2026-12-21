## idea: How it works
Corners work like the edges. One alg swaps the buffer with one other place, and setup moves bring every target there.
The buffer is UBL, with its sticker on the U face: {A}. The alg is a Y-perm without its first and last move:
`R U' R' U' R U R' F' R U R' U' R' F R`
It swaps UBL with DFR, sticker {A} with sticker {P}, which is on the R face. It also swaps the edges UB and UL, and a second Y-perm swaps them back.
> New to this? Do the lesson for edges first. It explains memorizing step by step.
## letters: Letters
A corner has three stickers, and so three letters. Each face again has four letters, clockwise from its top left corner: U has {ABCD}, L has {EFGH}, F has {IJKL}, R has {MNOP}, B has {QRST} and D has {UVWX}.
The buffer is {A}, with {E} and {R} on its sides. You never go to these three, so there are 21 targets.
Edges and corners use the same letters. That is no problem, because you memorize them apart.
## setups: Setup moves
A setup brings the target sticker to {P}. It must not move the buffer UBL or the edges UB and UL, so use only R, F and D.
- {C} (UFR) needs `F`. So do `F`, the Y-perm, and `F'`.
- {T} (BDR) needs `D'`.
- {G} (LDF) needs `D2 R`.
- {P} needs nothing.
You never need more than two moves. Try to find them on a solved cube first, and then compare with the Algs tab.
## tracing: Memorizing
This is the scramble from the lesson for edges, with white on top and green in front:
@solve R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | DPSHKILNXQ | DPHGMB
- The U sticker of the buffer is white, and the piece also has orange and green. White on the U face, between L and F: {D}.
- At {D} is a red sticker, with yellow and green. On the R face, between D and F: {P}.
- At {P} is an orange sticker, with yellow and blue. On the L face, between D and B: {H}.
Go on until the buffer piece turns up: {DPHGMB}.
> Look at all three stickers. The one you follow tells you the face, and the other two tell you the corner. One more is not enough: white and orange are on both UBL and UFL.
## breaks: Cycle breaks and twisted corners
If the buffer piece turns up too early, go to any unsolved corner and trace on until you come back to it. Write down the letter where you come back.
@solve B2 U L F L' D' B2 D2 F' D2 B' U' F' R' F R | ERLCK AWNXPVA | QFJOU HVH
The first cycle is {QFJOU}. The second starts at {H}, goes on to {V}, and comes back to {H}.
You may come back to another sticker of the same corner. Then that is the letter you write down.
A **twisted corner** is in its place, but turned. It is a cycle with two letters: any sticker of the corner, and then the letter where that sticker belongs. If you see at {C} the sticker that belongs to {J}, write {CJ}.
## parity: Parity
Each target takes one Y-perm, and each Y-perm swaps UB and UL. An odd number of corners always comes with an odd number of edges, so two corners and two edges are left.
@basic
Solve the edges, do the parity alg, then solve the corners:
`R U R' F' R U2 R' U2 R' F R U R U2 R' U'`
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOQEJSLHIN | IGCHQWV | parity
@advanced
Trace the corners first. If their number is odd, trace the edges as if UB and UL had changed places: {edge:A} becomes {edge:D}, {edge:Q} becomes {edge:E}, and the other way round. The last Y-perm then puts everything right.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOEJSLHIN | IGCHQWV
@end
## tip-twists: Two twisted corners
This alg turns UFR clockwise and UFL counterclockwise, and moves nothing else. It replaces four targets:
`R' D R D' R' D R U' R' D' R D R' D' R U`
For the other direction do it backwards:
`U' R' D R D' R' D R U R' D' R D R' D' R`
Bring other corners there with a setup, and leave both out of your memo.
## tip-cancel: Save moves
Setups that start with the same face often cancel out. After {L} you undo with `D'`, and {H} starts with `D2`. Together they are just `D`.
## tip-breaks: Good cycle breaks
You may break into any unsolved corner. {P} needs no setup, and {C}, {L}, {M}, {O}, {T} and {U} need just one quarter turn.
## tip-next: What comes after OP
Orozco uses commutators, but only one letter at a time. It is a good step towards 3-style, and faster than OP. For edges, M2 is the usual next method. You can change one and keep the other.
