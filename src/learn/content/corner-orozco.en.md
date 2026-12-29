## idea: How it works
Orozco solves one corner at a time, like OP. But instead of setup moves and a Y-perm, every target gets a short commutator.
The **buffer** is UFR, with its sticker on the U face: {C}. The **helper** is UBR, with {B} on the U face. For a target you need its **insert**: moves that bring the target sticker to {B} and leave the rest of the U layer as it was. For {O} (RDB) that is `R D R'`.
Then it goes like this:
- `R D R'`: the insert brings the target up to UBR.
- `U'`: the interchange. The buffer piece goes to UBR, and the target piece moves on to UBL.
- `R D' R'`: undo the insert. It takes the buffer piece down to {O}, where it belongs.
- `U`: turn the U layer back.
Together that is the commutator `[R D R', U']`. The piece from the buffer is solved, the target piece is now at UBR, and the helper piece is in the buffer.
---
**The second target of a pair** is done backwards: `[U', R D R']`, or `U'`, insert, `U`, undo the insert. It solves the piece at UBR and brings the helper piece back home.
In a pair, the `U` at the end of the first target and the `U'` at the start of the second cancel. So a pair is: first insert, `U'`, undo it, second insert, `U`, undo it.
## letters: Buffer and helper
The buffer is {C}, with {J} and {M} on its sides. You never go to these three, so there are 21 targets. All three stickers of UBR are among them:
- {B} needs nothing. Just go on to the next target, in either place of a pair.
- {N} and {Q} are the other sides of UBR. Their algorithms turn UBR and the buffer in place, and are in the chapter on special targets.
@letters 3 | flat
In OP you started from {E}. Now you start from {C}, and {E} is a target like the others.
## inserts: Inserts
After the insert, the U layer must be as it was, with only the target at UBR. So inserts use R, B and D, and every R or B is undone before the `U'`.
- {O} (RDB) needs `R D R'`, {H} (LDB) `R D' R'`, and {L} (FDL) `R D2 R'`.
- {T} (BDR) needs `B' D' B`, {K} (FDR) `B' D B`, and {G} (LDF) `B' D2 B`.
- {P} and {S} need one D move first: {P} is `D` and the insert of {T}, `D B' D' B`. {S} is `D'` and the insert of {O}, `D' R D R'`.
- The D face has one insert of its own, for {W}: `R2 D R2 D' R2`. The others are a D move and that insert: {V} needs `D R2 D R2 D' R2`, {U} starts with `D2`, and {X} with `D'`.
---
All inserts are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say the steps while you practice: in, U', out, U. For the second target: U', in, U, out.
## special: Special targets
UFL and UBL are in the U layer themselves. An insert would move them, and `U'` would then move the wrong pieces. These six stickers have algorithms of their own, marked as special in the Algorithms tab:
@case D | | U' R' F R' B2 R F' R' B2 R2 U
@case A | | R' F R' B2 R F' R' B2 R2
@case F | | R' U' R' D' R U R' D R2
@case E | | R2 D R' U R D' R' U' R'
@case I | | R2 D R' U2 R D' R' U2 R'
@case R | | R' U2 R' D' R U2 R' D R2
The first two are A-perms, and the other four are COLLs.
---
If you do not know them yet, take two steps. An L move brings the target to the D layer, and does not touch the buffer or UBR. Then do the commutator of the place where it is now, and undo the L move:
@case D | L | [R D2 R', U']
@case F | L | [B' D2 B, U']
@case A | L' | [D' R D R', U']
@case E | L' | [R D' R', U']
@case R | L2 | [R D2 R', U']
@case I | L2 | [D' R D R', U']
---
{N} and {Q} are UBR itself. Their algorithms turn UBR and the buffer in place:
@case N | | [U, R' D R D' R' D R]
@case Q | | [R' D R D' R' D R, U]
Every special algorithm is done backwards in the second place of a pair too. For {D} that is `[L: [U', R D2 R']]`.
## tracing: Memorizing
Memorize as in OP, but start from the buffer UFR. Scramble a cube like this, with {colour:U} on top and {colour:F} in front:
@trace R2 F D' L' B' L2 U2 L' F' U' B2 U F2 U2 R U' L' U | DPSHKILNXQ | NRFKSU
The pairs are {NR}, {FK} and {SU}. The first letter of each pair is solved with its algorithm, and the second with its algorithm backwards.
## breaks: Cycle breaks and twisted corners
Cycle breaks work as in OP. If the buffer piece turns up too early, go to any unsolved corner and trace on until you come back to it. Write down the letter where you come back.
@trace B2 U L F L' D' B2 D2 F' D2 B' U' F' R' F R | ERLCK AWNXPVA | TGEND HVH
Pairs do not care about cycles: {VH} is one pair, with {H} backwards.
If UBR is not solved, start a new cycle there, at {B}. It costs nothing.
---
A **twisted corner** is two letters, as in OP: any sticker of the corner, and then the letter where that sticker belongs.
## parity: Parity
If the number of targets is odd, the last one has no partner. Do its algorithm as for a first target, as if {B} came after it. Then UFR and UBR have changed places. The number of edge targets is odd too, and what comes next depends on your method for edges.
**With OP edges**, solve the corners first and the edges after them. Every T-perm swaps UFR and UBR, so after an odd number of them they are back in their places. You need no parity algorithm.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | UGOQEJSLHIN | HQWVAIG
---
**With M2 edges**, do as the lesson on M2 says. Solve the edges, do the parity algorithm of M2, and solve the corners. Then UFR and UBR are swapped, together with UB and UL, and the parity algorithm that you know from OP swaps both back.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | GOQEJSLHINB | HQWVAIG | parity | m2
---
**With 3-style edges** and the buffer UF, trace the edges as if UF and UR had changed places. If UF or UR is in its place, it counts as unsolved now. At the end UF and UR are swapped, and so are UFR and UBR. This J-perm swaps both:
`R U R' F' R U R' U' R' F R2 U' R' U'`
## solve: A whole solve
- Trace the corners first, so that you know if their number is odd. Then trace the edges.
- With OP edges, solve the corners first. With M2 edges, solve the edges first.
- Each pair: the first target with its algorithm, the second backwards.
A scramble with both memos is under [Parity](parity), once for OP edges and once for M2 edges.
---
If exactly three corners are wrong at the end, you probably forgot to do a second target backwards. With {N} or {Q} as the second target, two corners are twisted instead. If UFR and UBR are swapped, together with UB and UL, you forgot the parity algorithm of OP.
Begin with the corners only, eyes open. Learn the special algorithms last, and use the two steps until then.
## tip-swap: Only one parity algorithm with M2 edges
With M2 edges, the way in the chapter on parity needs two algorithms, that of M2 and that of OP. Here you need only a J-perm at the end.
Trace the corners first. If the number of corner letters is odd, trace the edges as if UF and UR had changed places. A piece that belongs to {edge:C} goes to {edge:B} and the other way round, and the same for {edge:I} and {edge:M}. If UF or UR is in its place, it counts as unsolved now.
The number of edge targets is even now, so you don't need the parity algorithm of M2. Solve the edges, then the corners. Do the last corner target as usual, as if {B} came after it. At the end UF and UR are swapped, and so are UFR and UBR. This J-perm swaps both pairs back:
`R U R' F' R U R' U' R' F R2 U' R' U'`
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | GOQEJSLHM CTI | HQWVAIG | | m2
This is the scramble from the chapter on parity. After {edge:H} comes a piece that belongs to {edge:I}. Because of the swap, it goes to {edge:M}. The buffer piece is there, so a new cycle starts at {edge:C}. It ends with {edge:I}, because the last piece belongs to {edge:M}.
## tip-cancel: Pairs in fewer moves
Between two inserts, moves often cancel. In {OH} the undoing of {O} is `R D' R'`, and the insert of {H} is `R D' R'` too. Together they are `R D2 R'`:
`R D R' U' R D2 R' U R D R'`
## tip-forms: The other form
Some targets can also be solved with an insert to the buffer. These do the same as the algorithms in the app:
@case G | | [U, R' D R]
@case K | | [U, D' R' D R]
@case P | | [U, R' D' R]
@case S | | [U, R' D2 R]
## tip-dface: Shorter algorithms for the D face
After a cube rotation, 8-move commutators solve the D face too:
@case U | | [x': [R U R', D2]]
@case V | | [D' x': [R U R', D2]]
@case X | | [x: [D2, R' U' R]]
@case W | | [D x: [D2, R' U' R]]
To use one of them all the time, choose "Use this one". It is then your own algorithm in the Algorithms tab.
## tip-twists: Two twisted corners
The twist algorithm from OP works here too. It turns UFR clockwise and UFL counterclockwise, and moves nothing else. It replaces four targets:
`R' D R D' R' D R U' R' D' R D R' D' R U`
## tip-next: What comes after Orozco
In 3-style, the helper is not fixed: each pair is one commutator for both targets. Orozco already teaches you inserts and interchanges, so the step is small. With the buffer UFR you can keep it.
You can move on gradually. If you know the 3-style commutator for a letter pair, do that one. Do every other pair the Orozco way.
