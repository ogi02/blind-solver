## idea: How it works
On a 4x4 and a 5x5, every face has four **x-centers**: the center pieces at its corners, next to the corners of the cube. There are 24 of them, and each has one sticker.
U2 works like M2: one piece at a time, with a setup, a swap and the undoing. The swap is a single move:
`U2`
The **buffer** is Ubl, at the back left of the U face. `U2` swaps it with Ufr, at the front right, the **helper**. To solve a piece, bring the place where it belongs to Ufr, do `U2`, and undo what you did.
---
`U2` also swaps the other two x-centers of the U face and turns the whole U layer. The next `U2` turns it back. So after an even number of targets the U layer is as it was, and after an odd number it is half turned.
---
The four x-centers of one colour look the same. A piece can go to any place of its colour, and that makes memorizing a little different, but also easier.
> This lesson assumes that you know M2 or OP for the edges of a 3x3: setups, memorizing and cycle breaks work the same way here. The algorithms also work on a 5x5.
## letters: Letters, buffer and helper
The x-centers have their letters as the corners: on every face clockwise, from the top left as you look at the face, which is the back left on the U face. On the U face that is {A} at Ubl, {B} at Ubr, {C} at Ufr and {D} at Ufl.
@letters 5
---
The buffer is {A}. You never go to it, so there are 23 targets.
The helper is {C}. It needs no setup: just do `U2`.
{B} and {D} are special, because they share a slice with the buffer or the helper. The chapter about them comes after the setups.
## notation: Moves on big cubes
On a 4x4 and a 5x5, a lowercase letter turns only the slice next to that face, not the face itself:
@row r | The slice next to R. Turns like R
@row u d | The slices next to U and D
@row f b l | The same for F, B and L
@row Rw | R and r together, a wide move
---
Setups for U2 use these slices and R, F and D, but no U: a U turn would move the U layer itself. More on this is on the Notation page.
## setups: Setup moves
A setup brings the target to Ufr. Everything else in the U layer has to stay where it is: the other x-centers of the U face, and also the corners and edges. Take {E}, the x-center at Lub, with the setup `r u r'`:
- `r` turns the place Ufr down to the B face.
- `u` brings {E} from the L face to that place.
- `r'` brings it up to Ufr. Ubr went down and up with it, and `u` did not move it, so it is home again.
@case E | r u r' | U2
Then undo with `r u' r'`. The other places work in the same way:
- Most x-centers on the L, F, R and B faces need three moves: a slice out, `u` or `d`, the slice back. {J} (Fur) needs `f' u f`, and {G} (Ldf) needs `r' d r`.
- {F}, {K}, {P} and {Q} need four, such as `f r f' r'` for {F}.
- The D face needs five or six, such as `f R2 u2 R2 f'` for {U}.
---
All setups are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say what happens while you practice: out, in, back, U2. In the undoing it is the same backwards.
## special: B and D
{B} and {D} cannot be brought to Ufr without moving other pieces of the U layer. They have algorithms of their own, with no `U2` after them:
@case B | | U2 [r: [f u f', U']]
@case D | | U2 [f': [r' u' r, U]]
Both start with `U2`. Then a commutator, which moves three x-centers and nothing else, brings the target piece to the buffer. Like every other target, each of them leaves the U layer half turned.
---
After the first target of a pair the U layer is half turned: the place Ubr is at Ufl, and Ufl is at Ubr. So if {B} or {D} is the **second** target of a pair, use the algorithm of the other one:
- {B} and {D} change places.
For {EB}, solve {E} and then do the algorithm of {D}. For {BE}, do the algorithm of {B} as usual. {C} and the other 20 targets are not affected.
> "Second" means the second letter of a pair in your memo, also when a new cycle has started in between.
@solve U b2 f R' f' | WBXDENHO
In this example, {WB} needs the algorithm of {D} for its {B}, and {XD} needs the algorithm of {B}.
## tracing: Memorizing
Hold the cube with white on top and green in front. The colour of a place is the colour of its face: white U, green F, red R, blue B, orange L and yellow D. Scramble a 4x4 like this, and follow along:
@trace F2 r d' b' R' b d | JVQCKWTM
- Look at the buffer {A}. Its piece is green, so it goes to the F face: {I}, {J}, {K} or {L}. {I} already has a green piece. Take the first one that does not: {J}.
- At {J} is a yellow piece. Of the D face, {U} already has a yellow one, so take {V}.
- At {V} is a blue piece: {Q}. At {Q} is a white one: it belongs on the U face, and {C} has no white piece yet.
Go on in the same way. After {M} the piece in the buffer is white again, and every place on the U face has a white piece. You then have {JVQCKWTM}, in pairs {JV}, {QC}, {KW}, {TM}.
---
- A piece goes to a place of its colour that does not have that colour yet. If there are several, take the first in letter order, so that you never have to think about it.
- A place that you have chosen gets the right colour, so you go there only once, except at a cycle break.
> With "Show adjusted letters" in Settings, the examples also show the letters as you solve them, with the changed ones marked. In an example with a picture, they come at the last step.
## breaks: Cycle breaks
If the piece in the buffer is white and {B}, {C} and {D} all have white pieces, the cycle ends. If some places are still wrong, start a new cycle at the first of them, and go on as before.
@trace r' b' r | EXNHKOTH
After {E}, {X} and {N}, the buffer has a white piece, and the U face is all white. {H} is the first place that is wrong, so the next letter is {H}. The white piece goes there for now. Later, an orange piece comes to the buffer, and {H} is the only orange place without orange: the cycle ends with {H} again.
Pairs do not care about cycles: here the second pair is {NH}.
## parity: An odd number of targets
If the number of targets is odd, the last one has no partner, and the U layer stays half turned. Add {C} at the end: it is a bare `U2`, and turns the U layer back.
That works because the x-centers of a colour are interchangeable. At the end the buffer has a white piece, and so does Ufr: `U2` only swaps them.
@solve b2 F' b' | NWEBOXHC
The memo is {NWEBOXH}, seven letters, and {C} is added. In {EB} the {B} comes second, so do the algorithm of {D}.
## solve: A whole solve
On a 5x5 the x-centers come after the +-centers; on both cubes, before the wings, as set in Settings. Their algorithms move nothing but x-centers, after each pair.
@solve D R F2 R2 D Fw2 D' Rw2 Fw R' F' Rw' D F2 D' F D' B' U Rw2 B U2 Fw2 Uw2 F' R2 Fw L2 B2 L | RMINCEOFTKVHDWLXPC
- Memorize the x-centers. Count the letters, and add {C} if their number is odd.
- Go through the pairs once more, and notice where {B} or {D} comes second. Then put on the blindfold.
- Solve the x-centers pair by pair.
---
If the U layer is half turned at the end, you did one target too many or too few. If two or three x-centers are wrong, you probably forgot to swap a {B} or {D} that was the second of its pair.
Begin with eyes open, and check after every pair: the U layer is then as before.
## tip-memo: Swap while you memorize
You can also write the other letter down right away: whenever {B} or {D} comes second, memorize the other one. For {EB} you remember {ED}. Then every letter means just one algorithm. Choose one way and stay with it.
## tip-choose: Choosing places
When several places of a colour are free, you do not have to take the first one:
- Take a place with a short setup, such as {E}, {I} or {M}, rather than one on the D face.
- Avoid {B} and {D} when you can, or put them first in their pair.
- Prefer a place whose piece is not white, so that the cycle goes on.
Only do this when it comes easily. A memo that you trust is worth more than a few moves.
## tip-comms: Commutators
The algorithms of {B} and {D} contain commutators: three x-centers change places, and nothing else moves. One commutator can also do a whole pair, without any `U2`:
- {BC}: `[l: [b u b', U']]`
- {DC}: `[f: [u l u', R]]`
Commutators for every pair are a method of their own, with their own lesson later. Until then they are a good way to learn how x-centers move.
## tip-5x5: On a 5x5
Every algorithm in this lesson works on a 5x5 too, with `r`, `u` and the other slices as the second layer. The +-centers and the middle edges in the U layer stay where they are, like the corners.
