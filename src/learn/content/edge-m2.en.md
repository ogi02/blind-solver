## idea: How it works
M2 works like OP: one piece at a time, with a setup, a swap and the undoing. The difference is the swap. It is not a T-perm of 14 moves, but a single move:
`M2`
The **buffer** is now DF, and the swap brings it to UB, the **helper**. To solve a piece, bring the place where it belongs to UB, do `M2`, and undo what you did.
---
`M2` also swaps UF and DB, and turns the centers between them. The next `M2` swaps them back. So after an even number of targets the M slice is as it was, and after an odd number it is half turned.
The corners stay as they are, after every single target. You can combine M2 with any method for corners.
> This lesson assumes that you can solve the edges with OP. The letters, the memorizing and the cycle breaks are the same.
## letters: Buffer and helper
The buffer is DF, with its sticker on the D face: {U}. The other side is {K}. You never go to these two, so there are 22 targets.
@letters 3 | flat
---
The helper is UB. It has two letters: {A} on the U face and {Q} on the B face.
- {A} needs no setup. Just do `M2`.
- {Q} is the other side of the same piece. Its setup has to flip UB, and so it is longer.
In OP you started from {B}. Now you start from {U}, and {B} and {M} are targets like the others.
## setups: Setup moves
A setup brings the target sticker to {A}, on top of UB. The other three edges of the M slice, UF, DB and the buffer DF, must be in their places when you do the `M2`. That is why most setups have three moves. Take {J} (FR), with the setup `U R U'`:
- `U` turns the place UB to the right side.
- `R` brings the target there.
- `U'` turns it back to UB, and UF is home again too.
Then do `M2`, and undo with `U R' U'`. The other places work the same way:
- Stickers on the L and R faces use `B` in place of `U`. {M} (RU) needs `B' R B`, and {E} (LU) needs `B L' B'`.
- All others use `U`. {L} (FL) needs `U' L' U`, and {V} (DR) needs `U R2 U'`.
- {B}, {D}, {H} and {N} need one more move first, for example `R' U R U'` for {B}.
---
All setups are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say what happens while you practice: out, in, back, M2. In the undoing it is the same backwards.
## slice: Targets in the M slice
UF and DB are in the M slice themselves. A setup would take them out of it, and `M2` would then swap the wrong pieces. So they have algorithms of their own, with no `M2` after them:
@case C | | U2 M' U2 M'
@case W | | M U2 M U2
@case I | | U' R' F' R S R' F R S' U M2
@case S | | M2 U' S R' F' R S' R' F R U
Like every other target, each of them leaves the M slice half turned.
---
Now the one new rule of this method. After the first target of a pair the M slice is half turned: the place UF is at DB, and DB is at UF. So if one of these four is the **second** target of a pair, use the algorithm of the other place:
- {C} and {W} change places.
- {I} and {S} change places.
For {JC}, solve {J} and then do the algorithm of {W}. For {CJ}, do the algorithm of {C} as usual. The other 18 targets are not affected.
> "Second" means the second letter of a pair in your memo, also when a new cycle has started in between.
## tracing: Memorizing
Hold the cube with white on top and green in front, scramble it like this, and follow along:
@trace D2 U R D F' R2 D R B' F R B2 L2 F2 R' D B2 D' | BPGIFVSREN | FGCKQH
- Look at the D sticker of the buffer DF. It is white, and the other side of the piece is red. That belongs to UR, with white on the U face: {B}.
- At {B} is a red sticker, with green on the other side. It belongs to the R face, next to F: {P}.
- At {P} is an orange sticker with yellow. It belongs to the L face, next to D: {G}.
Go on until you find the yellow and green piece, which belongs in the buffer. You then have {BPGIFVSREN}, in pairs {BP}, {GI}, {FV}, {SR}, {EN}.
---
Memorize the letters as you see them. When you solve, look out for {C}, {W}, {I} and {S}. In {GI} the {I} comes second, so do the algorithm of {S}. In {SR} the {S} comes first, so do its own algorithm.
> With "Show adjusted letters" in Settings, the examples also show the letters as you solve them, with the changed ones marked. In an example with a picture, they come at the last step.
---
Check with open eyes first, and always look after two targets. Then the M slice is as before, and two more edges are solved. In between the cube looks wrong, and that is fine.
## breaks: Cycle breaks and flipped edges
Cycle breaks work as in OP. If the buffer piece turns up too early, go to any unsolved place, and trace on until you come back to it. If UB is not solved, take {A}. It costs only one move.
@trace D' U B R F D U F R U' L' D2 U2 F2 L' R F2 U | GIRVN ASMLEJA | XIWLQM KP
The first cycle is {GIRVN}. At {N} is the buffer piece. Go on with {A}, and trace until a piece belongs at {A} again. Pairs do not care about cycles: the third pair is {NA}, and {S} is the first letter of the fourth.
---
A **flipped edge** has two letters again. For a flipped UF write {CI}. If it falls into one pair, do the algorithm of {C} and then the one of {S}.
The **buffer** can also be flipped in its place. It needs no letters of its own. Go to any unsolved place, as in a cycle break. Another edge is flipped too, or a cycle ends at the other sticker of the place where it started, and that turns the buffer as well.
## parity: Parity
If the number of targets is odd, the last one has no partner, and the M slice stays half turned. The number of corner targets is odd then too. It happens in half of all solves.
@basic
Solve the edges, and do this algorithm before the corners:
`D' L2 D M2 D' L2 D`
It turns the M slice back, and leaves UB and UL swapped. **With OP corners** that is all you need, because an odd number of Y-perms swaps UB and UL back.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | GOQEJSLHINB | FLMXNOK | parity
---
**With Orozco or 3-style corners** and the buffer UFR, do the same algorithm after the edges. Solve the corners, and take {corner:B} as the partner of the last target. This leaves UBR and UFR swapped, together with UB and UL. The parity algorithm that you know from OP swaps both back:
`R U R' F' R U2 R' U2 R' F R U R U2 R' U'`
> If the last target is {corner:B} itself, leave it out and do the parity algorithm right away. With {corner:N} or {corner:Q} do the same, but then two twisted corners are left, for a twist algorithm.
@advanced
This way is for OP corners. Trace the corners first. If their number is odd, trace the edges as if UB and UL had changed places. A piece that belongs to {A} goes to {D} and the other way round, and the same for {Q} and {E}.
The number of edge targets is even now, so the M slice ends as it should. Solve the edges, then the corners. The odd number of Y-perms swaps UB and UL back, and you need no parity algorithm.
@solve R2 U' R B2 D2 L2 U2 R D' B2 U2 B' U R2 D2 B' L2 D2 | GOEJSLHINB | FLMXNOK
This is the same scramble. After {O} comes a piece that belongs to {Q}. Because of the swap, it goes to {E}. Later nothing goes to {Q}, because the piece there belongs to {E}, and so it counts as solved.
@end
## solve: A whole solve
- Trace the corners, then the edges. With the advanced way for parity the order matters, because you have to know first if the number is odd.
- Go through the edges in pairs once more, and notice where {C}, {W}, {I} or {S} comes second. Then put on the blindfold.
- Solve the edges, do the parity algorithm if you need it, and solve the corners.
---
If the M slice is half turned at the end, you did one target too many or too few, or forgot the parity algorithm. If exactly three edges are wrong, you probably forgot to swap a {C}, {W}, {I} or {S} that was the second of its pair.
Begin with only the edges, eyes open. Learn the algorithms of {I} and {S} last, and look them up until then. When the edges work with the blindfold on, add the corners.
## tip-comms: Whole pairs instead of the long algorithms
The algorithms of {I} and {S} are long. If the other letter of the pair has a setup, you can solve both letters at once with that setup. The steps depend on which letter comes first:
- {I} is first: `M2`, setup, `M`, undo, `M`
- {I} is second: `M'`, setup, `M'`, undo, `M2`
- {S} is first: `M2`, setup, `M'`, undo, `M'`
- {S} is second: `M`, setup, `M`, undo, `M2`
If {I} or {S} is first, you begin with `M2`. If it is second, you end with `M2`. With {J} and its setup `U R U'` it looks like this:
- {IJ}: `M2`, `U R U'`, `M`, `U R' U'`, `M`
- {JI}: `M'`, `U R U'`, `M'`, `U R' U'`, `M2`
- {SJ}: `M2`, `U R U'`, `M'`, `U R' U'`, `M'`
- {JS}: `M`, `U R U'`, `M`, `U R' U'`, `M2`
After the pair the M slice is as it was.
---
Do the long algorithms if the other letter is {A} or {Q}, because they are on the helper itself. Do them also if both letters are from {C}, {W}, {I} and {S}, and for a last letter without a partner. There a second target changes places as usual: for {AI}, do `M2` and then the algorithm of {S}.
> In the steps of this tip nothing changes places, so use the letters as you traced them. With the tip "Swap while you memorize" you remember {JI} as {JS}, and would do the wrong steps.
## tip-comms-short: Whole pairs with UF and DB
This one is optional, because the algorithms of {C} and {W} are short anyway. Here you do the setup of the other letter, four moves, and the undoing:
- {C} is first: setup, `U2 M' U2 M`, undo
- {C} is second: setup, `M' U2 M U2`, undo
- {W} is first: setup, `M' D2 M D2`, undo
- {W} is second: setup, `D2 M' D2 M`, undo
With {J} it looks like this:
- {CJ}: `U R U'`, `U2 M' U2 M`, `U R' U'`
- {JC}: `U R U'`, `M' U2 M U2`, `U R' U'`
- {WJ}: `U R U'`, `M' D2 M D2`, `U R' U'`
- {JW}: `U R U'`, `D2 M' D2 M`, `U R' U'`
---
It works with {A} and {Q} too. {A} has no setup, so only the four moves are left. Use a setup that does not turn the cube: not the ones with `x'`, `l` or `r'` from "Other algorithms". It does not work if both letters are from {C}, {W}, {I} and {S}.
> Here too, use the letters as you traced them. With the tip "Swap while you memorize" you remember {JC} as {JW}, and would do the wrong steps.
## tip-memo: Swap while you memorize
You can also write the other letter down right away: whenever {C}, {W}, {I} or {S} comes second, memorize its partner. For {JC} you remember {JW}. Then every letter means just one algorithm, and there is nothing to think about with the blindfold on. Choose one way and stay with it.
## tip-swap: No parity algorithm
With OP corners, the advanced way in the parity chapter saves the parity algorithm in half of your solves. It is the same trick as for OP edges, with the same letters.
## tip-breaks: Good cycle breaks
Start a new cycle at {A} if you can. Otherwise take a place with a short setup, such as {J}, {L}, {R} or {T}. You can also choose the start so that {I} or {S} is in a pair that you can solve as a whole.
## tip-flips: Flipped edges
If UF and UB are both flipped, use the algorithm that you know from OP. It replaces four targets:
`M' U M' U M' U2 M U M U M U2`
Depending on your grip, you can do `U'` in place of `U`. Then change all four of them, never only some. `U2` stays.
Do it only after an even number of targets, while the M slice is as it should be.
## tip-algs: Other algorithms
Many people like to turn the cube a little and use only U, L and R. These setups do the same as the ones with `B`:
@case M | x' U' R U | M2
@case O | x' U' R' U | M2
@case E | x' U L' U' | M2
@case G | x' U L U' | M2
@case N | l U' R' U | M2
@case H | r' U L U' | M2
For {I} and {S} the main algorithms use only U, R, F and S turns, with no D. As always, if {I} is the second target of a pair, do the algorithm of {S}, and the other way round. These older algorithms, with D, M and R2, do the same:
@case I | | D M' U R2 U' M U R2 U' D' M2
@case S | | M2 D U R2 U' M' U R2 U' M D'
To use one of them all the time, save it as your own in the Algorithms tab.
## tip-setups: Several setups for LB and RB
If you hold the cube as usual, these setups for {H} and {N} need no rotation and no `B`:
@case H | u' L' u | M2
@case N | u R u' | M2
---
So one letter can have several setups. The letters before and after it decide which one saves you a rotation. Take {N}:
- In {JN} you do {J} with `U R U'` and hold the cube as usual. Go on with `u R u'`.
- In {MN}, with `x' U' R U` for {M} from the tip above, the cube is turned. Go on with `l U' R' U`.
Undoing {M} ends with `x`, and {N} then begins with `l`. Together they are just `R`, so you do not turn the cube back between the two letters. The whole pair {MN}:
`x' U' R U M2 U' R' U R U' R' U M2 U' R U l'`
