## idea: How it works
On a 5x5, every face has four **+-centers**: the center pieces next to the middle of the face, between its x-centers, in the shape of a plus. There are 24 of them, and each has one sticker. A 4x4 has none, so this lesson is for the 5x5 only.
U2 works as for the x-centers: one piece at a time, with a setup, a swap and the undoing. The swap is a single move:
`U2`
The **buffer** is Ul, on the left of the U face. `U2` swaps it with Ur, on the right, the **helper**. To solve a piece, bring the place where it belongs to Ur, do `U2`, and undo what you did.
---
`U2` also swaps Ub and Uf, and turns the whole U layer. The next `U2` turns it back. So after an even number of targets the U layer is as it was, and after an odd number it is half turned.
---
The four +-centers of one colour look the same. A piece can go to any place of its colour, as with the x-centers.
> This lesson assumes that you know U2 for x-centers, or M2 or OP for the edges of a 3x3: setups, memorizing and cycle breaks work the same way here.
## letters: Letters, buffer and helper
The +-centers have their letters as the edges: on every face clockwise, from the top as you look at the face, which is the back on the U face. On the U face that is {A} at Ub, {B} at Ur, {C} at Uf and {D} at Ul.
@letters 5
---
The buffer is {D}. You never go to it, so there are 23 targets.
The helper is {B}. It needs no setup: just do `U2`.
{A} and {C} are special, because they are on the M slice and `U2` swaps them. The chapter about them comes after the setups.
## notation: Moves on a 5x5
A lowercase letter turns only the slice next to that face, not the face itself. On a 5x5 there is also a middle slice between them:
@row r | The slice next to R. Turns like R
@row u d f b l | The slices next to the other faces, in the same way
@row M | The middle slice between R and L. Turns like L
@row E | The middle slice between U and D. Turns like D
@row S | The middle slice between F and B. Turns like F
---
Setups for U2 use these slices and R, F and D, but no U: a U turn would move the U layer itself. More on this is on the Notation page.
## setups: Setup moves
A setup brings the target to Ur. Everything else in the U layer has to stay where it is: the other +-centers and x-centers of the U face, and also the corners, wings and middle edges. Take {P}, the +-center at Rf, with the setup `r E r'`:
- `r` turns the place Ur down to the B face, to Br.
- `E` brings {P} from the R face to that place.
- `r'` brings it up to Ur. The other pieces that `r` moved went down and up with it, and `E` turned only the middle row, so they are home again.
@case P | r E r' | U2
Then undo with `r E' r'`. The other places work in the same way:
- Many +-centers need three moves: `r` or `S` out, then `E`, `u` or `d`, and back. {I} (Fu) needs `S' u S`, and {K} (Fd) needs `S d S'`.
- Others need four, such as `S r S' r'` for {E}.
- The D face needs `S' u2 S` for {V}, and one D turn before it for the other three, such as `D S' u2 S` for {U}.
---
All setups are in the Algorithms tab. Try to find them on a solved cube before you look.
> Say what happens while you practice: out, in, back, U2. In the undoing it is the same backwards.
## special: A and C
{A} and {C} cannot be brought to Ur without moving other pieces of the U layer. They have algorithms of their own, with no `U2` after them:
@case A | | U2 [r: [f E' f', U']]
@case C | | [r: [U', f E' f']] U2
The algorithm of {A} starts with `U2`, and then a commutator, which moves three +-centers and nothing else, brings the target piece to the buffer. The algorithm of {C} is the same backwards: the commutator first, then `U2`. Like every other target, each of them leaves the U layer half turned.
---
After the first target of a pair the U layer is half turned: the place Ub is at Uf, and Uf is at Ub. So if {A} or {C} is the **second** target of a pair, use the algorithm of the other one:
- {A} and {C} change places.
For {VC}, solve {V} and then do the algorithm of {A}. For {AM}, do the algorithm of {A} as usual. {B} and the other 20 targets are not affected.
> "Second" means the second letter of a pair in your memo, also when a new cycle has started in between.
@solve f2 b R' D | AMVCXFOH
In this example, {AM} starts with the algorithm of {A}, and {VC} needs the algorithm of {A} for its {C}.
## tracing: Memorizing
Hold the cube with white on top and green in front. The colour of a place is the colour of its face: white U, green F, red R, blue B, orange L and yellow D. Scramble a 5x5 like this, and follow along:
@trace U b' r | AHVTBJWN
- Look at the buffer {D}. Its piece is white, so it goes to the U face: {A}, {B} or {C}. {A} does not have a white piece. Take it: {A}.
- At {A} is an orange piece. Of the L face, {E}, {F} and {G} already have orange ones, so take {H}.
- At {H} is a yellow piece: {U} already has yellow, so {V}. At {V} is a blue one, and {T} is the first place of the B face without blue.
Go on in the same way. After {N} the piece in the buffer is white again, and every place on the U face has a white piece. You then have {AHVTBJWN}, in pairs {AH}, {VT}, {BJ}, {WN}.
---
- A piece goes to a place of its colour that does not have that colour yet. If there are several, take the first in letter order, so that you never have to think about it.
- A place that you have chosen gets the right colour, so you go there only once, except at a cycle break.
> With "Show adjusted letters" in Settings, the examples also show the letters as you solve them, with the changed ones marked. In an example with a picture, they come at the last step.
## breaks: Cycle breaks
If the piece in the buffer is white and {A}, {B} and {C} all have white pieces, the cycle ends. If some places are still wrong, start a new cycle at the first of them, and go on as before.
@trace r2 U2 b' | VAHWNJTJ
After {V}, {A}, {H}, {W} and {N}, the buffer has a white piece, and the U face is all white. {J} is the first place that is wrong, so the next letter is {J}. The white piece goes there for now. Later, a green piece comes to the buffer, and {J} is the only green place without green: the cycle ends with {J} again.
Pairs do not care about cycles: here the third pair is {NJ}. In {VA} the {A} comes second, so do the algorithm of {C}.
## parity: An odd number of targets
If the number of targets is odd, the last one has no partner, and the U layer stays half turned. Add {B} at the end: it is a bare `U2`, and turns the U layer back.
That works because the +-centers of a colour are interchangeable. At the end the buffer has a white piece, and so does Ur: `U2` only swaps them.
@solve D2 F2 S' | MVEBOXGB
The memo is {MVEBOXG}, seven letters, and {B} is added. {B} can also be an ordinary target, as in {EB}: then it is a bare `U2` too.
## parity-big: With wings and middle edges
On a 5x5 the +-centers come first, then the x-centers, the wings, the middle edges and the corners, as set in Settings. Later steps can move +-centers, but their parity algorithms put them back:
- After an odd number of r2 wing targets the r slice is half turned, and with it the +-centers at Ur, Fr, Dr and Br. The wing parity algorithm turns it back, so the +-centers are solved again.
- After an odd number of M2 targets for the middle edges the middle slice is half turned, and with it the +-centers at Ub, Uf, Fu, Fd, Db, Df, Bu and Bd. The M slice of the M2 algorithms is that middle slice, and the M2 parity algorithm turns it back.
So the +-centers need nothing extra: solve them, and the later steps leave them solved.
## solve: A whole solve
The +-centers are first. Their algorithms move nothing but +-centers, after each pair.
@solve Lw' Uw' Rw' Dw' Lw U Bw2 Dw L Uw2 B Dw F2 R' F2 Dw' F Uw Fw' Lw2 Dw2 F' D' L' Fw2 D R' Bw2 D Bw U Rw D2 Fw2 U2 Lw2 B' Uw B2 U2 | ARIUSJVCMWKEGNGHPXHB
- Memorize the +-centers. Count the letters, and add {B} if their number is odd.
- Go through the pairs once more, and notice where {A} or {C} comes second. Then put on the blindfold.
- Solve the +-centers pair by pair.
---
Here the memo has 19 letters, so {B} is added, and in {VC} the {C} comes second. If the U layer is half turned at the end, you did one target too many or too few. If two or three +-centers are wrong, you probably forgot to swap an {A} or {C} that was the second of its pair.
Begin with eyes open, and check after every pair: the U layer is then as before.
## tip-memo: Swap while you memorize
You can also write the other letter down right away: whenever {A} or {C} comes second, memorize the other one. For {VC} you remember {VA}. Then every letter means just one algorithm. Choose one way and stay with it.
## tip-choose: Choosing places
When several places of a colour are free, you do not have to take the first one:
- Take a place with a three-move setup, such as {P} or {I}, rather than one with four.
- Avoid {A} and {C} when you can, or put them first in their pair.
- Prefer a place whose piece is not white, so that the cycle goes on.
Only do this when it comes easily. A memo that you trust is worth more than a few moves.
## tip-comms: Commutators
The algorithms of {A} and {C} contain a commutator: three +-centers change places, and nothing else moves. One commutator can also do a whole pair:
- {CB}: `[r: [U', f E' f']]`
- {AB}: `[U2 r: [f E' f', U']]`
The first one is the algorithm of {C} without its `U2`, because {B} is a bare `U2`. Commutators for every pair are a method of their own, with their own lesson later. Until then they are a good way to learn how +-centers move.
