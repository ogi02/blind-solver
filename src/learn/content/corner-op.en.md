## idea: How it works
You start with the corners. There are only eight of them, so there is less to remember than with the edges.
The buffer for the corners is UBL, with its sticker on the L face: {E}. The algorithm is a Y-perm without its first and last move:
`R U' R' U' R U R' F' R U R' U' R' F R`
It swaps UBL with DFR, sticker {E} with sticker {V}, which is on the D face. So a piece that belongs at {V} is solved with just this algorithm.
---
The place where the piece in the buffer belongs is called the **target**. If the target is not {V}, bring it there first with a move or two. Then do the Y-perm, and undo those moves. Now the piece is where it belongs, and the next one is in the buffer.
That is the whole method: one algorithm, and a few short moves before and after it.
---
The Y-perm also swaps the edges UB and UL. The next Y-perm swaps them back. In the examples of this lesson only the corners are mixed. Then the number of targets is always even, and the edges end up where they were.
> Before you go on, you should be able to do this Y-perm without looking and without thinking.
## letters: Buffer and targets
These are the letters of the corners. Tap a sticker to see which three belong to one corner.
@letters 3 | flat
The buffer is {E}, with {A} and {R} on its other sides. You never go to these three, so there are 21 targets.
## setups: Setup moves
The moves that bring the target to {V} are called the **setup**. Four examples:
- {V} is there already. Just do the Y-perm.
- {T} (BDR) needs `R`. So do `R`, the Y-perm, and `R'` to undo it.
- {C} (UFR) needs `F2 D`. Undo it with `D' F2`.
- {H} (LDB) needs `D' R`. Undo it with `R' D`.
> Do the setup, the Y-perm and the undoing as one unit. Most mistakes happen when the undoing is forgotten or turned the wrong way.
---
A setup must not move the buffer UBL or the edges UB and UL, so it uses only R, F and D. You never need more than two moves.
Do not learn a list by heart. Take a solved cube, choose a letter, and find out how its sticker gets to {V}. All setups are in the Algorithms tab, if you want to compare.
## tracing: Memorizing
Now you can go to any target. To find out which ones, you follow the pieces from place to place and note the letters. This is called **tracing**.
Scramble a cube like this, with white on top and green in front. Only the corners are mixed:
@trace F2 R2 B2 D' F2 D' U2 R2 D U2 L2 R2 B U' F' U B U' F | | IVXLJQ
- Look at the L sticker of the buffer. It is green, and the piece also has white and orange. So it belongs on the F face, between U and L: {I}.
- Now look at {I}. The sticker there is yellow, and the piece also has green and red. It belongs on the D face, between F and R: {V}.
- At {V} is a yellow sticker, with blue and orange. It belongs on the D face, between B and L: {X}.
Go on until you find the piece that belongs in the buffer. You then have {IVXLJQ}.
> Look at all three stickers. The one you follow tells you the face, and the other two tell you the corner. One more is not enough: green and white are on both UFL and UFR.
---
Now solve the corners in the same order, with your eyes open. For {I} the setup is `F R'`, so do `F R'`, the Y-perm, and `R F'`. {V} is just the Y-perm. After every letter one more corner is solved, and after the last one the whole cube.
## memo: Words and a story
With the blindfold on, you can't look at your letters. So put them in pairs: {IV}, {XL} and {JQ}. Make a word from each pair, and a short story from the words:
@words corner | IVXLJQ | Ivy grows over an extra large shirt that belongs to a jack and queen.
Picture the scene. The stranger it is, the easier it comes back.
While you solve, go through the story and turn every word back into its two letters.
---
**A single last letter**
The number of letters is even here, but in other scrambles it can be odd. Then the last letter has no pair. End the story with a word that starts with it.
---
This is a common way to start. If something else works better for you, do that. You don't need a list of words before you begin: make them up as you go.
## breaks: Cycle breaks and twisted corners
In the last example, tracing took you through all the unsolved corners and back to the buffer. Such a round is called a **cycle**.
Often the buffer piece turns up while other corners are still unsolved. Then you need a **cycle break**: go to any unsolved corner, and write down its letter. That sends the buffer piece there, and brings the piece from that corner into the buffer. Trace on until you come back to the same corner, and write down the letter there too.
@trace L' R2 U2 L2 D B2 U B2 R2 F2 D' R2 U' R' U2 R' U F2 L' U' | | NDCTG HVH
The first cycle is {NDCTG}. The second starts at {H}, goes on to {V}, and comes back to {H}.
You may come back to another sticker of the same corner. Then that is the letter you write down.
When you solve, the first letter of a new cycle does not finish a corner yet. The last one does.
For the story, the cycles do not matter. Just take the letters in pairs from the beginning: {ND}, {CT}, {GH}, {VH}.
---
A **twisted corner** is in its place, but turned. It is a cycle with two letters: any sticker of the corner, and then the letter where that sticker belongs. If you see at {C} the sticker that belongs to {J}, write {CJ}.
The buffer piece can also be in the buffer from the start, solved or twisted. Then begin with a cycle break. A twisted buffer needs no letters of its own: it is solved together with the others.
> Before you stop tracing, look at every corner once more. Except for the buffer, each one is either solved or in your memo.
## practice: Practice
Take a cube, and as many days as you like. Tick a stage when you are ready for the next one. A 2x2 works too, and there is more about it below.
@stage cornersOpen | Corners, eyes open
Scramble the cube with a scramble that mixes only the corners. Trace them and write the memo down. Then solve them one letter at a time, looking at the cube.
> **Ready for the next stage when** all corners are solved, two scrambles in a row.
@stage cornersBlind | Corners, blindfolded
The same, but without paper. Turn the letter pairs into words, make a short story of them, put the blindfold on, and solve.
> **Ready for the next stage when** all corners are solved once, blindfolded.
@end
---
**Practise on a 2x2**
A 2x2 has only corners, so it is just right for this lesson. The letters, the setups and the Y-perm are the same, and so are the scrambles.
It has no centers to show you how to hold it. Scramble it with white on top and green in front, and keep holding it that way until it is solved.
A scramble made for a 2x2 is fine too. The number of letters can be odd then, but there are no edges that could be left swapped.
---
**With a normal 3x3 scramble**
Here the edges are mixed too, and the number of corner letters is odd half of the time. You can still practise with it: all corners get solved in the same way. The lesson on the edges shows what an odd number means for the rest of the cube.
## tip-twists: Two twisted corners
This algorithm turns UFR clockwise and UFL counterclockwise, and moves nothing else. It replaces four targets:
`R' D R D' R' D R U' R' D' R D R' D' R U`
For the other direction do it backwards:
`U' R' D R D' R' D R U R' D' R D R' D' R`
Bring other corners there with a setup, and leave both out of your memo.
## tip-cancel: Save moves
Setups that start with the same face often cancel out. After {W} you undo with `D`, and {H} starts with `D'`. The two cancel out.
## tip-breaks: Good cycle breaks
You may break into any unsolved corner. {V} needs no setup, and {G}, {J}, {M}, {T}, {U} and {W} need just one quarter turn.
## tip-other: Other tutorials
Some tutorials start from {A} and swap it with {P}. The setups are then different, so do not mix the two.
