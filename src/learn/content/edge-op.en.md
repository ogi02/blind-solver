## idea: How it works
The edges work like the corners: a buffer, one algorithm, and a setup for every target. Only the buffer and the algorithm are different.
The buffer is UR, with its sticker on the U face: {B}. The algorithm is the T-perm:
`R U R' U' R' F R2 U' R' U' R U R' F'`
It swaps UR with UL, sticker {B} with sticker {D}. To reach any other place, bring it to {D} first, do the T-perm, and undo what you did.
---
The T-perm also swaps two corners, UBR and UFR. The next T-perm swaps them back, just as every second Y-perm puts UB and UL back.
> Before you start, you should be able to do the T-perm without looking and without thinking.
## letters: Buffer and targets
These are the letters of the edges. Every edge has two.
@letters 3 | flat
The buffer is {B}, and the sticker on its side is {M}. You never go to these two, so there are 22 targets.
## setups: Setup moves
A setup brings the target sticker to {D}, on top of UL. Three examples:
- {D} is there already. Just do the T-perm.
- {L} (FL) needs `L'`. So do `L'`, the T-perm, and `L` to undo it.
- {J} (FR) needs `Dw2 L`. Undo it with `L' Dw2`.
---
A setup must not move the buffer UR or the corners UBR and UFR. That leaves the moves L, D, Lw and Dw.
Find the setups yourself again, on a solved cube, and compare with the Algorithms tab.
## tracing: Memorizing
Tracing works as with the corners, and it is easier, because an edge has only two stickers. In this scramble only the edges are mixed. Hold white on top and green in front again:
@trace R2 F2 U L2 F2 D' L2 U' B2 D2 U' R' D2 B' F' R2 D' F L' R' U' | DPSHKILNXQ |
- Look at the U sticker of the buffer. It is white, and the other side of the piece is orange. White and orange belongs to UL, with white on the U face: {D}.
- Now look at {D}. The sticker there is red, with green on the other side. It belongs to the R face, next to F: {P}.
- At {P} is a blue sticker with yellow. It belongs to the B face, next to D: {S}.
Go on until you find the piece that belongs in the buffer. You then have {DPSHKILNXQ}.
---
Now solve with your eyes open: the T-perm for {D}, then the setup for {P}, the T-perm, undo, and so on. After every letter one more edge is solved.
## memo: Sounds
There are more edges than corners, so this memo is longer. Many people don't make words for it, but say each pair as a short sound, one after the other:
@words edge | DPSHKILNXQ
Say them to yourself a few times, like a line of a song. If the sounds don't stick, use words for the edges too.
---
**Edges last, edges first**
Sounds fade quickly, and a story lasts longer. So when you solve the whole cube, memorize the edges last, and solve them first, right after you put on the blindfold. The story of the corners can wait that long.
---
**A single last letter**
With an odd number of letters, the last one has no pair here either. Just say the letter at the end.
## breaks: Cycle breaks and flipped edges
Cycle breaks work as with the corners. If the buffer piece turns up too early, go to any unsolved edge, and trace on until you come back to it.
@trace D' R B2 L2 F2 R U2 F2 D2 L' U2 R' F2 U' L2 R2 B F' L' U' | ERLCK AWNXPVA |
The first cycle is {ERLCK}. At {K} is the buffer piece. UB is not solved, so go on with {A}, then {WNXPV}. The piece at {V} belongs back at {A}, so {A} comes again at the end.
You may come back to the other sticker of the edge you started from. If you broke in at {A} and the last piece belongs at {Q}, the cycle ends with {Q}.
---
A **flipped edge** is in its place, but the wrong way round. Like a twisted corner, it is a cycle of its own with two letters. For a flipped UF write {CI}: go there once with each sticker.
If the buffer piece is in the buffer from the start, solved or flipped, begin with a cycle break here too. A flipped buffer needs no letters of its own.
> When you look for a cycle break, count what you have. Edges that are already solved are the easiest to overlook.
## parity: Parity
So far only the corners or only the edges were mixed, and the number of letters was always even. When the whole cube is mixed, it can be odd. If it is odd for the edges, it is odd for the corners too. This is called **parity**, and it happens in half of all solves.
Then the last T-perm leaves UBR and UFR swapped, and the last Y-perm leaves UB and UL swapped. There are two ways to deal with that.
@basic
Solve the edges, do the parity algorithm, then solve the corners. The algorithm swaps both pairs:
`R U R' F' R U2 R' U2 R' F R U R U2 R' U'`
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOQEJSLHIN | FLMXNOK | parity
> Always do it between the edges and the corners, not at the end. Your corner memo only works once UBR and UFR are back in their places.
@advanced
Trace the corners first. If their number is odd, trace the edges as if UB and UL had changed places. A piece that belongs to {A} goes to {D} and the other way round, and the same for {Q} and {E}.
Solve the edges, then the corners. The odd number of Y-perms swaps UB and UL back, and the number of edge targets is even now. You need no parity algorithm.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOEJSLHIN | FLMXNOK
This is the same scramble. After {O} comes a piece that belongs to {Q}. Because of the swap, it goes to {E}. Later nothing goes to {Q}, because the piece there belongs to {E}, and so it counts as solved.
@end
---
A 2x2 has no edges, so it has no parity either.
## solve: A whole solve
You learned the corners first. In a whole solve you still memorize them first, but **you solve the edges first**:
- Trace the corners, and make a story.
- Trace the edges, and say them as sounds.
- Go through both in your head once more. Then put on the blindfold.
- Solve the edges.
- If the number of edge letters is odd, do the parity algorithm.
- Solve the corners.
---
Try it with your eyes open. You know both memos already, the corners from the last lesson and the edges from this one:
@solve R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | DPSHKILNXQ | IVXLJQ
Both numbers are even, so there is no parity here.
Before you do whole solves on your own, get to know the edges alone, as you did with the corners.
## practice: Practice
Again, take as many days as you like, and tick a stage when you are ready for the next one.
@stage edges | Edges, eyes open
Scramble the cube with a scramble that mixes only the edges. Trace them and write the memo down. Then solve them one letter at a time, looking at the cube.
> **Ready for the next stage when** all edges are solved, two scrambles in a row.
@stage edgesBlind | Edges, blindfolded
The same, but without paper. Say the letter pairs to yourself as sounds, put the blindfold on, and solve.
> **Ready for the next stage when** all edges are solved in two out of three tries.
## tip-jperm: J-perms for the M slice
The T-perm is not the only algorithm that swaps the buffer with something. Two J-perms swap UR with UF and with UB. They move the same two corners as the T-perm, so you can mix them freely.
@case C | | R U R' F' R U R' U' R' F R2 U' R' U'
@case A | | R' U2 R U R' U2 L U' R U L'
With them, the other M slice targets need just one move as a setup, and not three:
@case I | M' | R' U2 R U R' U2 L U' R U L'
@case K | M' | R U R' F' R U R' U' R' F R2 U' R' U'
@case Q | M | R U R' F' R U R' U' R' F R2 U' R' U'
@case S | M | R' U2 R U R' U2 L U' R U L'
@case U | M2 | R' U2 R U R' U2 L U' R U L'
@case W | M2 | R U R' F' R U R' U' R' F R2 U' R' U'
To use one of them all the time, save it as your own in the Algorithms tab.
## tip-slices: Slices instead of wide moves
In every setup you can do `E` in place of `Dw`, and `M` in place of `Lw`. The direction stays the same, and a half turn stays a half turn:
- {F} works with `E' L` in place of `Dw' L`.
- {A} works with `M2 D' L2` in place of `Lw2 D' L2`.
- {J} works with `E2 L` in place of `Dw2 L`.
Undo it with the same slice. Use whichever is easier for your hands.
## tip-swap: No parity algorithm
With the advanced way in the parity chapter you never do a parity algorithm. It costs a little attention when you memorize, and saves an algorithm in half of your solves.
## tip-flips: Two flipped edges
If UF and UB are both flipped, this algorithm flips them and moves nothing else. It replaces four targets:
`M' U M' U M' U2 M U M U M U2`
Other flipped edges can be brought there with a setup. Leave both out of your memo.
## tip-breaks: Good cycle breaks
You may break into any unsolved place. Choose one with a short setup, such as {D}, {L}, {R} or {X}, or one that makes a letter pair you like.
## tip-cancel: Save moves
The undoing of one target and the setup of the next often start with the same face. After {L} you undo with `L`, and {X} starts with `L2`. Together they are just `L'`.
