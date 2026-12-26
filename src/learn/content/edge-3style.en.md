## idea: What a commutator is
3-style solves two targets at a time. Every pair of letters has one algorithm, and these are **commutators**: short algorithms that move exactly three pieces and leave the rest of the cube as it was.
A commutator is written **[A, B]**. It means: do A, then B, then A backwards, then B backwards. So `[U', R' E R]` is `U' R' E R U R' E' R`.
- One part is the **interchange**: one move that changes which piece is in one place of a layer. Here it is `U'`, in the U layer.
- The other part is the **insert**: moves that take one piece out of that place and put another one in, and leave the rest of the layer as it was. Here it is `R' E R`.
The insert and the interchange each move many pieces, but they share only one place. So when both are undone, only three pieces have changed places.
## example: A commutator step by step
This is the algorithm for the pair {BF}. The buffer piece goes to {B} (UR), the piece from there goes to {F} (LF), and the piece from {F} comes to the buffer.
@case BF | | [U', R' E R]
- `U'`: the interchange. The buffer piece goes from UF to UR.
- `R' E R`: the insert. It takes the buffer piece out of UR and brings the piece from {F} up in its place. The rest of the U layer stays as it is.
- `U`: the interchange backwards. The piece from {F} comes to UF, and the piece of UR comes back to UR.
- `R' E' R`: the insert backwards. It takes that piece down to {F} and brings the buffer piece back up to UR.
Try it slowly on a solved cube, and watch the three edges.
## setups: Setup moves
Often the three pieces are not in places that one insert and one interchange can reach. Then a few **setup moves** bring them there first, and are undone at the end. That is written **[S: [A, B]]**: S, then the commutator, then S backwards. The algorithms of the app have at most three setup moves.
@case BD | | [M2 U: [M, U2]]
Here `M2 U` is the setup, and `[M, U2]` is a commutator with an insert of one move. Moves next to each other often merge: at the end, `U2` and the `U'` that undoes the setup make `U`. So you do this algorithm as `M2 U M U2 M' U M2`.
Many algorithms use the M slice, because it moves UF, the buffer, together with UB, DF and DB.
## letters: Buffer and targets
The **buffer** is UF, with its sticker on the U face: {C}. Its other side is {I}. You never go to these two, so there are 22 targets.
Two targets on different edges make one of 440 pairs, and the Algorithms tab has all of them. Find a pair by its first letter, or type it.
A pair backwards is the inverse: swap the two parts of the commutator. {FB} is `[R' E R, U']`.
> Why UF: most 3-style solvers start the edges from UF. It is easy to reach with U, R and M moves, and most comm sheets are written for it. Some solvers use another buffer, such as DF, the buffer of M2. With another buffer every algorithm is different. The app teaches UF only, and all its algorithms are for UF.
## tracing: Memorizing
Memorize as in OP, but start from the buffer UF. This is the scramble from the lesson on OP, with white on top and green in front:
@trace R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | FTGAMEJWRU | IVXLJQ
- At {C}, the U sticker of the buffer, is an orange sticker. The edge also has green: it belongs to LF, on the L face: {F}.
- At {F} is a blue sticker, with red. On the B face, at BR: {T}.
- At {T} is an orange sticker, with yellow. On the L face, at LD: {G}.
Go on until the buffer piece turns up: {FTGAMEJWRU}, in pairs {FT}, {GA}, {ME}, {JW} and {RU}. Each pair is one algorithm.
> The corners are solved with OP here, from {corner:E}, as in the lesson on OP. Their memo {corner:IVXLJQ} is the same as there.
## breaks: Cycle breaks and flipped edges
Cycle breaks work as in OP. If the buffer piece turns up too early, go to any unsolved edge and trace on until you come back to it. Write down the letter where you come back.
A **flipped edge** is two letters, as in OP: any sticker of the edge, and then the letter where that sticker belongs.
@trace U2 R2 D' L' U F2 L' B R L' U2 D2 L U' B2 U D2 R B L2 B' L' | PMSAKHLTVG DE | DST BCKGQ
The first cycle is {PMSAKHLTVG}. Then UL is still flipped: {DE}. Here both letters are one pair. A pair of two stickers of one edge has an algorithm of its own, which flips that edge and the buffer. These flips are in the Algorithms tab too, with the other pairs of the same first letter.
If the two letters of a flipped edge fall into two pairs, each is a target like the others.
## parity: Parity
If the number of edge targets is odd, the number of corner targets is odd too.
**With 3-style corners**, take {B} as the partner of the last edge target. Then UF and UR have changed places, as if you had traced the edges with UF and UR swapped. The last corner target goes with {corner:B}, which leaves UFR and UBR swapped. At the end this J-perm swaps both pairs back:
`R U R' F' R U R' U' R' F R2 U' R' U'`
@solve U2 D2 R' D' L2 B D2 F U R2 L' B2 L U2 R2 L' U' R' U2 R2 F R2 | KQFEVHMNG | GBPRWIS | | | 3style
Here the last pair of the edges is {GB}, and that of the corners is {SB}. With Orozco corners it is the same, as the lesson on Orozco explains.
**With OP corners**, trace the edges as if UB and UL had changed places: {A} becomes {D}, {Q} becomes {E}, and the other way round. Then the number of edge targets is even. Solve the edges and then the corners. The odd number of Y-perms swaps UB and UL back, and you need no parity algorithm.
@solve U2 D2 R' D' L2 B D2 F U R2 L' B2 L U2 R2 L' U' R' U2 R2 F R2 | KEVHMNG ALA | TDXJUNK
## solve: A whole solve
- Trace the corners first, so that you know if their number is odd. Then trace the edges.
- Solve the edges pair by pair, then the corners. With 3-style or Orozco corners, do the J-perm at the end if the number was odd. With OP corners, the memo swap of UB and UL is all you need.
If exactly three edges are wrong at the end, you probably did a pair backwards, such as {FB} instead of {BF}.
Learn the algorithms one first letter at a time. For each one, find the insert and the interchange before you learn the moves.
## tip-learn: Learning 440 algorithms
- Start with the pairs that need no setup, such as {BF}. Their commutators have only an insert and an interchange.
- Learn a pair and its reverse together: the reverse is the same two parts the other way round.
- Practise with eyes open first, and say the pair while you do its algorithm.
## tip-own: Your own algorithms
Every pair can have your own algorithm. Open it in the Algorithms tab and type it, with brackets if you like. The app checks that it does exactly that pair and nothing else, and you can always go back to the algorithm from the app.
## tip-flips: Flip algorithms
A flip algorithm is the same for a pair and for its reverse: {DE} and {ED} both flip UF and UL. The one in the app is a commutator too:
@case DE | | [F E F2 E2 F, U']
