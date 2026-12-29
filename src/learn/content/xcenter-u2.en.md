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
@letters 4 5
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
Setups for U2 use these slices and D, but no U: a U turn would move the U layer itself. More on this is on the Notation page.
## setups: Setup moves
A setup brings the target to Ufr. Everything else in the U layer has to stay where it is: the other x-centers of the U face, and also the corners and edges. Take {E}, the x-center at Lub, with the setup `r u r'`:
- `r` turns the place Ufr down to the B face.
- `u` brings {E} from the L face to that place.
- `r'` brings it up to Ufr. Ubr went down and up with it, and `u` did not move it, so it is home again.
@case E | r u r' | U2
Then undo with `r u' r'`. The other places work in the same way:
- Most x-centers on the L, F, R and B faces need three moves: a slice out, `u` or `d`, the slice back. {J} (Fur) needs `f' u f`, and {G} (Ldf) needs `r' d r`.
- {F}, {K}, {P} and {Q} need four, such as `f r f' r'` for {F}.
- On the D face, {V} needs `r2 D' r2 D r2`. Bring the other three to {V} first, and go on with its setup: {U} with `D`, {W} with `D'` and {X} with `D2`.
---
All setups are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say what happens while you practice: out, in, back, U2. In the undoing it is the same backwards.
## special: B and D
{B} and {D} cannot be brought to Ufr without moving other pieces of the U layer. There are two ways to solve them.
@basic
{B} and {D} have algorithms of their own, with no extra `U2` after them:
@case B | | [Rw' F': [U r U', l']] U2
@case D | | U2 [Rw' F': [l', U r U']]
The algorithm of {B} is a commutator, which moves three x-centers and nothing else, and then a `U2`. The algorithm of {D} is the same backwards. Like every other target, each of them leaves the U layer half turned.
---
After the first target of a pair the U layer is half turned: the place Ubr is at Ufl, and Ufl is at Ubr. So if {B} or {D} is the **second** target of a pair, use the algorithm of the other one:
- {B} and {D} change places.
For {EB}, solve {E} and then do the algorithm of {D}. For {BE}, do the algorithm of {B} as usual. {C} and the other 20 targets are not affected.
> "Second" means the second letter of a pair in your memo, also when a new cycle has started in between.
@solve U b2 f R' f' | WBXDENHO
In this example, {WB} needs the algorithm of {D} for its {B}, and {XD} needs the algorithm of {B}.
@advanced
One commutator solves {B} or {D} together with the other letter of the pair. The steps depend on which letter comes first, and * is the other letter:
- {B}*: `U2`, setup of *, `U'`, undo, `U'`
- *{B}: `U`, setup of *, `U`, undo, `U2`
- {D}*: `U2`, setup of *, `U`, undo, `U`
- *{D}: `U'`, setup of *, `U'`, undo, `U2`
Use the letters as you traced them: {B} and {D} do not change places here. For {EB}, with the setup `r u r'` of {E}, you do:
`U r u r' U r u' r' U2`
After the pair the U layer is as it was.
---
It does not work in two cases. Then do the basic algorithms:
- The other letter is {C}, also when you added it to an odd number of letters.
- Both letters are special: {BD} or {DB}.
> Do not combine this with the tip "Swap while you memorize". With it you remember {EB} as {ED}, and would do the wrong steps.
@end
## tracing: Memorizing
The piece in the buffer goes to a place of its colour. For each colour, start with the first letter that is not solved yet. Every time that colour comes up again, go on with the next one, until all centers of that colour are solved.
- {Colour:U} has only {B}, {C} and {D}, because {A} is the buffer.
- A letter that is in your memo counts as solved.
---
Hold the cube with {colour:U} on top and {colour:F} in front. The colour of a place is the colour of its face: {colour:U} U, {colour:F} F, {colour:R} R, {colour:B} B, {colour:L} L and {colour:D} D. Scramble a 4x4 like this, and follow along:
@trace F2 r d' b' R' b d | JVQCKWTM
> With "Show adjusted letters" in Settings, the examples also show the letters as you solve them the basic way, with the changed ones marked. In an example with a picture, they come at the last step.
## breaks: Cycle breaks
If the piece in the buffer is {colour:U} and {B}, {C} and {D} all have {colour:U} pieces, the cycle ends. If some places are still wrong, start a new cycle at the first of them. The {colour:U} piece goes there for now, so this place is not solved yet. When its colour comes up, go there again, before the other places of that colour: the new cycle ends with it.
@trace r' b' r | EXNHKOTH
Pairs do not care about cycles: here the second pair is {NH}.
## parity: An odd number of targets
If the number of targets is odd, the last one has no partner, and the U layer stays half turned. Add {C} at the end: it is a bare `U2`, and turns the U layer back.
That works because the x-centers of a colour are interchangeable. At the end the buffer has {colour:U a} piece, and so does Ufr: `U2` only swaps them.
@solve b2 F' b' | NWEBOXHC
The memo is {NWEBOXH}, seven letters, and {C} is added.
## solve: A whole solve
A common order on a 4x4 is x-centers, wings, corners. On a 5x5 it is +-centers, x-centers, wings, middle edges, corners. The centers come before the wings because the parity algorithm of the wings also moves centers of the U face. If they were not solved yet, that would spoil your memo.
@solve D R F2 R2 D Fw2 D' Rw2 Fw R' F' Rw' D F2 D' F D' B' U Rw2 B U2 Fw2 Uw2 F' R2 Fw L2 B2 L | RMINCEOFTKVHDWLXPC
- Memorize the x-centers. Count the letters, and add {C} if their number is odd.
- Go through the pairs once more, and notice those with {B} or {D}. Then put on the blindfold.
- Solve the x-centers pair by pair.
---
If the U layer is half turned at the end, you did one target too many or too few. If two or three x-centers are wrong, and you solve {B} and {D} the basic way, you probably forgot to swap a {B} or {D} that was the second of its pair.
Begin with eyes open, and check after every pair: only x-centers have moved, and the U layer is as before.
## tip-memo: Swap while you memorize
You can also write the other letter down right away: whenever {B} or {D} comes second, memorize the other one. For {EB} you remember {ED}. Then every letter means just one algorithm. Choose one way and stay with it.
## tip-choose: Choosing places
When several places of a colour are free, you do not have to take the first one:
- Take a place with a short setup, such as {E}, {I} or {M}, rather than one on the D face.
- If you solve {B} and {D} the basic way, avoid them when you can, or put them first in their pair.
- Prefer a place whose piece is not {colour:U}, so that the cycle goes on.
Only do this when it comes easily. A memo that you trust is worth more than a few moves.
## tip-turn: Turn the cube
`r` is easier to turn than `f`. Turn the whole cube with `y'`, so that the F face comes to the right. Do the setup with `r` instead of `f`, then `U2`, and undo the setup. Then turn the cube back with `y`.
- This makes {H}, {J}, {L}, {N}, {R} and {T} easier.
- {F} and {P} also use `r`, which would become `b`. Leave them as they are.
Your letters do not change: {J} is still the same place on the cube, and you only see it on the right now. The buffer is now at Ufl and the helper at Ubr, so `U2` swaps them as before.
@case J | y' r' u r | U2
The undoing is `r' u' r y`, and its `y` turns the cube back. If both letters of a pair get easier, turn back only after the second one:
- {JT}: `y'`, `r' u r U2 r' u' r`, `r d' r' U2 r d r'`, `y`
> If you prefer `l`, turn the cube with `y` and back with `y'`. Then `f` becomes `l`.
## tip-comms: Commutators
The algorithms of {B} and {D} contain commutators: three x-centers change places, and nothing else moves. One commutator can also do a whole pair, without any `U2`:
- {BC}: `[Rw' F': [U r U', l']]`
- {CB}: `[Rw' F': [l', U r U']]`
These are the algorithms of {B} and {D} without their `U2`, because {C} is just a `U2`. Commutators for every pair are a method of their own, with their own lesson later. Until then they are a good way to learn how x-centers move.
## tip-5x5: On a 5x5
Every algorithm in this lesson works on a 5x5 too, with `r`, `u` and the other slices as the second layer. The +-centers and the middle edges in the U layer stay where they are, like the corners.
