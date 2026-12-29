## fails: When a solve fails
You take off the blindfold and a few pieces are wrong. Find the picture that looks like your cube, and tap it. Solved pieces are grey.
The pictures and causes are for solves with OP for edges and corners.
Which pieces are wrong can differ on your cube. Look at how many there are and how they sit.
---
With a scramble for only the corners or only the edges, the number of letters is always even, and you need no parity algorithm. If your number is odd, a letter is missing or there is one too many. On a 2x2, or if the edges were mixed too, look only at the corners in the pictures.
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
