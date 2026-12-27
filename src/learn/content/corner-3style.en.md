## idea: How it works
3-style solves two corner targets at a time, with one **commutator** for each pair of letters. A commutator moves exactly three pieces and leaves the rest of the cube as it was.
---
A commutator is written **[A, B]**: do A, then B, then A backwards, then B backwards. So `[R' D R, U]` is `R' D R U R' D' R U'`.
- The **insert** takes one piece out of a place in a layer and puts another one in, and leaves the rest of that layer as it was. Here it is `R' D R`.
- The **interchange** is one move that changes which piece is in that place. Here it is `U`, in the U layer.
Most corner commutators have 8 moves: an insert of three moves, and an interchange of one.
## example: A commutator step by step
This is the algorithm for the pair {BG}. The buffer piece goes to {B} (UBR), the piece from there goes to {G} (LDF), and the piece from {G} comes to the buffer.
@case BG | | [R' D R, U]
- `R' D R`: the insert. It brings the piece from {G} up to UFR, the buffer, and takes the buffer piece down. The rest of the U layer stays as it is.
- `U`: the interchange. The piece from {G} goes on to UFL, and the piece from {B} comes to UFR.
- `R' D' R`: the insert backwards. It takes the piece from {B} down to {G}, and brings the buffer piece back up.
- `U'`: the interchange backwards. The buffer piece goes to UBR, and the piece from {G} comes back to UFR.
Try it slowly on a solved cube, and watch the three corners.
## setups: Setup moves
If no insert and interchange reach the three pieces, a few **setup moves** bring them there first, and are undone at the end. That is written **[S: [A, B]]**. The algorithms of the app have at most three setup moves.
@case DU | | [D': [L2, D' R2 D]]
Here `D'` is the setup. Moves next to each other often merge: the last `D` of the commutator and the `D` that undoes the setup make `D2`.
---
A pair backwards is the inverse: swap the two parts of the commutator. {GB} is `[U, R' D R]`.
## letters: Buffer and targets
The **buffer** is UFR, with its sticker on the U face: {C}. Its other sides are {J} and {M}. You never go to these three, so there are 21 targets.
@letters 3 | flat
---
Two targets on different corners make one of 378 pairs, and the Algorithms tab has all of them. Find a pair by its first letter, or type it.
> Why UFR: most 3-style solvers start the corners from UFR. It is easy to reach with R, U and D moves, most comm sheets are written for it, and it is also the buffer of Orozco. Some solvers use another buffer, such as UBL, the buffer of OP. With another buffer every algorithm is different. The app teaches UFR only, and all its algorithms are for UFR.
## tracing: Memorizing
Memorize as in OP, but start from the buffer UFR. This is the scramble of the whole solve in the lesson on OP edges, with white on top and green in front:
@trace R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | FTGAMEJWRU | NRFKSU | | 3style
- At {C}, the U sticker of the buffer, is a red sticker. The piece also has white and blue: it belongs to UBR, on the R face: {N}.
- At {N} is a blue sticker, with white and orange. On the B face, at UBL: {R}.
- At {R} is an orange sticker, with white and green. On the L face, at UFL: {F}.
Go on until the buffer piece turns up: {NRFKSU}, in pairs {NR}, {FK} and {SU}. Each pair is one algorithm.
## breaks: Cycle breaks and twisted corners
Cycle breaks work as in OP. If the buffer piece turns up too early, go to any unsolved corner and trace on until you come back to it. Write down the letter where you come back.
@trace F' D B' L2 U2 D2 R F L F' U' B' U2 F2 B' L B' D2 R' F2 R2 U | OXQSFJD BNRUM | L APQWE DI | | 3style
After {L} the buffer piece turns up. The next cycle starts at {A} and comes back to UBL at {E}, another sticker of it. Then UFL is still twisted: {DI}.
---
A **twisted corner** is two letters, as in OP: any sticker of the corner, and then the letter where that sticker belongs. Here both letters are one pair. A pair of two stickers of one corner has an algorithm of its own, which twists that corner and the buffer. These twists are in the Algorithms tab too, with the other pairs of the same first letter.
## parity: Parity
If the number of corner targets is odd, the last one goes as a pair with {B}, UBR. Then UFR and UBR have changed places. The number of edge targets is odd too, and what comes next depends on your method for edges.
---
**With 3-style edges**, the last edge target goes as a pair with {edge:B}, UR. At the end this J-perm swaps UF and UR, and UFR and UBR:
`R U R' F' R U R' U' R' F R2 U' R' U'`
@solve U2 D2 R' D' L2 B D2 F U R2 L' B2 L U2 R2 L' U' R' U2 R2 F R2 | KQFEVHMNG | GBPRWIS | | 3style
---
**With OP edges**, solve the corners first and the edges after them. Every T-perm swaps UFR and UBR, so after an odd number of them they are back in their places. You need no parity algorithm.
@solve U2 D2 R' D' L2 B D2 F U R2 L' B2 L U2 R2 L' U' R' U2 R2 F R2 | TXIUALDOR | GBPRWIS | | op
---
**With M2 edges**, do as the lesson on M2 says: the edges, the parity algorithm of M2, the corners, and the parity algorithm of OP.
## solve: A whole solve
- Trace the corners first, so that you know if their number is odd. Then trace the edges.
- With 3-style edges, solve the edges and then the corners, and the J-perm at the end if the number was odd.
---
If exactly three corners are wrong at the end, you probably did a pair backwards, such as {GB} instead of {BG}.
Learn the algorithms one first letter at a time. For each one, find the insert and the interchange before you learn the moves.
## tip-learn: Learning 378 algorithms
- Start with the 8-move pairs, such as {BG}. Many pairs with {B}, {D} or {A} as one letter have such an algorithm, with a U move as the interchange.
- Learn a pair and its reverse together: the reverse is the same two parts the other way round.
- If you know Orozco, you already know many inserts into UBR and the buffer.
## tip-own: Your own algorithms
Every pair can have your own algorithm. Open it in the Algorithms tab and type it, with brackets if you like. The app checks that it does exactly that pair and nothing else, and you can always go back to the algorithm from the app.
## tip-twists: Twist algorithms
The three pairs that twist a corner the same way share one algorithm: {DI}, {IF} and {FD} all twist UFR counterclockwise and UFL clockwise. The one in the app is a commutator too:
@case DI | | [R' D' R D R' D' R, U']
