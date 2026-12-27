## idea: How it works
You solve one piece at a time. One spot, the **buffer**, holds the piece you are solving next. An algorithm swaps it with the place where it belongs, and the piece from that place arrives in the buffer. Then you solve that one.
For edges the buffer is UR, and you need just one algorithm, the T-perm:
`R U R' U' R' F R2 U' R' U' R U R' F'`
It swaps the edges UR and UL. It also swaps the corners UBR and UFR, but a second T-perm swaps them back. So after an even number of T-perms the corners are untouched.
To reach any other place, bring it to UL first, do the T-perm, and undo what you did. That is why the whole method fits in one algorithm and a few short setups.
> Before you start, you should be able to do the T-perm without looking and without thinking.
## letters: Letters
Every sticker has a letter, because a piece can be put in its place in two ways. Each face has four letters for its edges, clockwise from the top: U has {ABCD}, L has {EFGH}, F has {IJKL}, R has {MNOP}, B has {QRST} and D has {UVWX}.
@letters 3 | flat
An edge has two stickers, and so two letters. UF is {C} on the U face and {I} on the F face. Putting a piece at {C} or at {I} puts it in the same place, but flipped.
The buffer is {B}, and the sticker on its side is {M}. You never have to go to either of them.
Always hold the cube the same way when you memorize. The examples here have white on top and green in front.
> You can change the letters in Settings. The lessons then use yours.
## setups: Setup moves
A setup brings the target sticker to {D}, on top of UL. Three examples:
- {L} (FL) needs `L'`. So do `L'`, the T-perm, and `L` to undo it.
- {J} (FR) needs `Dw2 L`. Undo it with `L' Dw2`.
- {D} is there already. Just do the T-perm.
A setup must not move the buffer UR or the corners UBR and UFR. That leaves the moves L, D, Lw and Dw, and M, which you will need for the shortcuts.
Do not learn the list by heart. Take a solved cube, choose a letter, and find out how its sticker gets to {D}. All setups are in the Algorithms tab, if you want to compare.
> Do the setup, the T-perm and the undoing as one unit. Most mistakes happen when the undoing is forgotten or turned the wrong way.
## tracing: Memorizing
Scramble a cube like this, with white on top and green in front, and follow along:
@trace R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | DPSHKILNXQ | IVXLJQ
- Look at the U sticker of the buffer. It is white, and the other side of the piece is orange. White and orange belongs to UL, with white on the U face: {D}.
- Now look at {D}. The sticker there is red, with green on the other side. It belongs to the R face, next to F: {P}.
- At {P} is a blue sticker with yellow. It belongs to the B face, next to D: {S}.
Continue until you find the piece that belongs in the buffer. You then have {DPSHKILNXQ}.
Memorize the letters in pairs, and say each pair as a short sound: {DP}, {SH}, {KI}, {LN}, {XQ}. If sounds don't stick, make a word from each pair. The guide “Start here” in Learn has examples.
Then solve: the setup for {D}, the T-perm, undo, then {P}, and so on. Check with open eyes first. After every step, one more edge is solved.
## breaks: Cycle breaks and flipped edges
Sometimes the buffer piece turns up while other edges are still unsolved. Then you start a new cycle: choose any unsolved place, and go there first. This sends the buffer piece away, and brings that place's piece into the buffer. Trace on until you come back to the place you started from, and write down that letter too.
@trace B2 U L F L' D' B2 D2 F' D2 B' U' F' R' F R | ERLCK AWNXPVA | NDCTG HVH
The first cycle is {ERLCK}. At {K} is the buffer piece. UB is not solved, so go on with {A}, then {WNXPV}. The piece at {V} belongs back at {A}, so {A} comes again at the end.
You may come back to the other sticker of the place you started from. Then write down that letter: if you broke in at {A} and the last piece belongs at {Q}, the cycle ends with {Q}.
A **flipped edge** is in its place, but the wrong way round. It is a cycle of its own with two letters. For a flipped UF write {CI}: go there once with each sticker.
> When you look for a cycle break, count what you have. Edges that are already solved are the easiest to overlook.
## parity: Parity
Each target takes one T-perm, and each T-perm swaps UBR and UFR. After an odd number of edge targets those two corners are the wrong way round. Whenever the number of edge targets is odd, the number of corner targets is odd too, and that leaves UB and UL swapped as well. This is parity, and it happens in half of all solves.
@basic
Memorize as usual. Solve the edges, do the parity algorithm, then solve the corners. The algorithm swaps both pairs back:
`R U R' F' R U2 R' U2 R' F R U R U2 R' U'`
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOQEJSLHIN | FLMXNOK | parity
> Always do it between the edges and the corners, not at the end. Your corner memo only works once UBR and UFR are back in their places.
@advanced
Trace the corners first. If their number is odd, trace the edges as if UB and UL had changed places. A piece that belongs to {A} goes to {D} and the other way round, and the same for {Q} and {E}.
Solve the edges, then the corners. The odd number of Y-perms swaps UB and UL back, and the number of edge targets is even now. You need no parity algorithm.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOEJSLHIN | FLMXNOK
This is the same scramble. After {O} comes a piece that belongs to {Q}. Because of the swap, it goes to {E}. Later nothing goes to {Q}, because the piece there belongs to {E}, and so it counts as solved.
@end
## solve: A whole solve
- Hold the cube the way you always do.
- Trace the corners, then the edges. If you use the basic way for parity, the order does not matter.
- Go through both in your head once more. Then put on the blindfold.
- Solve the edges, do the parity algorithm if you need it, and solve the corners.
Most people remember the edges by sound, because they come first and only have to last for a minute, and the corners as pictures.
Begin with only the edges, eyes open. Then edges blindfolded, then corners, and only then both. A first whole solve can take a quarter of an hour. That is normal.
## practice: Practice
Take a cube, and as many days as you like. Tick a stage when you are ready for the next one.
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
## tip-swap: No parity algorithm
With the advanced way in the parity chapter you never do a parity algorithm. It costs a little attention when you memorize, and saves an algorithm in half of your solves. It also works when you change to M2 later.
## tip-flips: Two flipped edges
If UF and UB are both flipped, this algorithm flips them and moves nothing else. It replaces four targets:
`M' U M' U M' U2 M U M U M U2`
Other flipped edges can be brought there with a setup. Leave both out of your memo.
## tip-breaks: Good cycle breaks
You may break into any unsolved place. Choose one with a short setup, such as {D}, {L}, {R} or {X}, or one that makes a letter pair you like.
## tip-cancel: Save moves
The undoing of one target and the setup of the next often start with the same face. After {L} you undo with `L`, and {X} starts with `L2`. Together they are just `L'`.
