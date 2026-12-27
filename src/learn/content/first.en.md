## practice: Practice
You have done whole solves with help. Now do them on your own, first with your eyes open and then with the blindfold.
@stage whole | A whole solve, eyes open
Scramble the whole cube. Memorize the corners first and the edges last. Solve the edges, then do the parity algorithm if their number of letters is odd, then solve the corners. Look at the cube, but not at notes.
> **Ready for the next stage when** the cube is solved on two scrambles, one of them with an odd number of edge letters.
@stage wholeBlind | A whole solve, blindfolded
The same with the blindfold on. Take all the time you need. A first solve can take a quarter of an hour, and most people need several tries.
> **You have made it when** you take off the blindfold, and the cube is solved.
## fails: When a solve fails
You take off the blindfold and a few pieces are wrong. Find the picture that looks like your cube, and tap it. Solved pieces are grey.
Which pieces are wrong can differ on your cube. Look at how many there are and how they sit.
---
Three or four edges are wrong, UB and UL among them, and all corners are right? Perhaps a letter was missing in your edge memo. Then the count was wrong too, and with it the choice about the parity algorithm.
@fail parity | UB and UL swapped, and two corners
- You had an odd number of edge letters and forgot the parity algorithm.
- You did the parity algorithm although the number was even.
- You left out a corner letter, or did one twice.
> **How to check:** count the edge letters in your memo. Odd means that you need the parity algorithm. If you got that right, it was a corner letter.
@fail edges | Two other edges swapped, and two corners
- You left out an edge letter while solving, or did one twice.
> **How to check:** one of the two edges usually belongs to that letter.
@fail edgeCycle | Three edges wrong
- You did two edge letters in the wrong order.
- You left out a whole pair of edge letters.
- An edge letter was missing in your memo, so the choice about the parity algorithm was wrong too. Then UB and UL are two of the three.
> **How to check:** after a wrong order or a missing pair, the three edges usually follow each other in your memo. After the last letter comes the buffer.
@fail cornerCycle | Three corners wrong
- You did two corner letters in the wrong order.
- You left out a whole pair of corner letters.
> **How to check:** the three corners usually follow each other in your memo. After the last letter comes the buffer.
@fail flip | Two edges flipped in place
- You used the letter on the other side of an edge, such as {U} instead of {K}.
- You overlooked a flipped edge when you memorized.
> **How to check:** scramble again and compare your memo with the cube. The place is right, but the letter is that of the wrong sticker, or both letters of a flipped edge are missing.
@fail twist | Two corners twisted in place
- You used another letter of the same corner, such as {corner:M} instead of {corner:J}.
- You overlooked a twisted corner when you memorized.
> **How to check:** scramble again and compare your memo with the cube. The place is right, but the letter is that of the wrong sticker, or both letters of a twisted corner are missing.
@fail layers | Whole layers turned
- You forgot to undo the last setup, or turned it the wrong way.
> **How to check:** turn the layers back. If the cube is solved then, everything else was right.
@fail many | Many pieces wrong
- Somewhere in the middle you forgot to undo a setup, or turned it the wrong way.
- You made a mistake inside a T-perm or Y-perm.
> **How to check:** you can't tell from the cube where it was. Scramble again, do the same memo with open eyes, and check after every letter.
@end
---
To read something again:
@link /learn/edge/op?chapter=parity | Lesson: parity
@link /learn/edge/op?chapter=breaks | Lesson: cycle breaks and flipped edges
@link /learn/corner/op?chapter=breaks | Lesson: cycle breaks and twisted corners
