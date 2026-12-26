## idea: What a blind solve is
A blind solve has three parts. You look at the scrambled cube and **memorize** it. You put on the **blindfold**. Then you **solve** the cube from memory, without another look.
Your usual method does not work here, because every step depends on what you see. So you solve one piece at a time instead, with algorithms that leave everything else in its place. That way you know where every piece goes before you start.
This guide uses Old Pochmann, or OP. One spot, the **buffer**, holds the piece you are solving. An algorithm swaps it with the place where it belongs, and the piece from that place comes into the buffer. For edges that algorithm is the T-perm, for corners a shortened Y-perm. Setup moves bring all other places within reach.
Every sticker has a letter, so all you have to remember is a row of letters: about 20 for a whole cube.
> The guide stays with OP for edges and corners, even if you chose other methods. It has the fewest algorithms to learn, and memorizing works almost the same way with the other methods. Your settings do not change.
**The way to your first solve**
- Learn how the letters work, and read the lesson for edges. The one for corners can wait until you need it.
- Read here how to remember the letters.
- Go through five stages, from edges with your eyes open to a whole solve with the blindfold.
- If a solve fails, look up what probably happened.
@link /learn/letters | Letters
@link /learn/edge/op | Lesson: OP edges
@link /learn/corner/op | Lesson: OP corners
## memo: Remembering the memo
Twenty letters are hard to remember one by one. In pairs, they turn into words and sounds. What follows is a common way to start. If something else works better for you, do that.
**Corners: words and a story**
Make a word from each pair, and a short story from the words. This is the memo from the lesson for corners, {corner:IVXLJQ}:
@words corner | IVXLJQ | Ivy grows over an extra large shirt that belongs to a jack and queen.
Picture the scene. The stranger it is, the easier it comes back.
**Edges: sounds**
Say each pair as a short sound, one after the other. This is the memo from the lesson for edges, {DPSHKILNXQ}:
@words edge | DPSHKILNXQ
Sounds fade quickly. So memorize the edges last and solve them first, right after you put on the blindfold. The story for the corners lasts longer.
> If the sounds don't stick, use words for the edges too.
**A single last letter**
With an odd number of letters, the last one has no pair. For corners, end the story with a word that starts with that letter. For edges, just say the letter at the end. It also reminds you of the parity algorithm.
**Letter pairs and flashcards**
Letter pairs are the place for your own words. With a fixed word for a pair, you don't have to think of one while you memorize. Flashcards help you learn the words, until they come by themselves.
None of this has to be filled in before your first solve. Make up words as you go, and save the ones you like.
@link /pairs | Letter pairs
@link / | Flashcards, on Home
@link /learn/edge/op?chapter=tracing | Memorizing edges
@link /learn/corner/op?chapter=tracing | Memorizing corners
## first: Your first blind solve
Five stages, each a little harder than the one before. Take a cube, and as many days as you like. Tick a stage when you are ready for the next one.
@stage edges | Edges, eyes open
Scramble the cube with a scramble that mixes only the edges. Trace them and write the memo down. Then solve them one letter at a time, looking at the cube.
> **Ready for the next stage when** all edges are solved, two scrambles in a row.
@link /learn/edge/op | Lesson: OP edges
@stage edgesBlind | Edges, blindfolded
The same, but without paper. Say the letter pairs to yourself as sounds, put the blindfold on, and solve.
> **Ready for the next stage when** all edges are solved in two out of three tries.
@link /learn/edge/op | Lesson: OP edges
@stage corners | Corners
Now only the corners are scrambled. Start with your eyes open and the memo on paper. Then turn the letter pairs into words, make a short story of them, and do it blindfolded.
> **Ready for the next stage when** all corners are solved once, blindfolded.
@link /learn/corner/op | Lesson: OP corners
@stage whole | A whole solve, eyes open
Memorize the corners first and the edges last. Solve the edges, then do the parity algorithm if their number of letters is odd, then solve the corners. Look at the cube, but not at notes.
If you want to follow a few first, do the example solves. They go letter by letter, with a picture of the cube after each one.
@link /learn/solves | Example solves
> **Ready for the next stage when** the cube is solved on two scrambles, one of them with an odd number of edge letters.
@link /learn/edge/op?chapter=parity | Lesson: parity
@link /learn/edge/op?chapter=solve | Lesson: a whole solve
@stage wholeBlind | A whole solve, blindfolded
The same with the blindfold on. Take all the time you need. A first solve can take a quarter of an hour, and most people need several tries.
> **You have made it when** you take off the blindfold, and the cube is solved.
@link /learn/edge/op?chapter=parity | Lesson: parity
@link /learn/edge/op?chapter=solve | Lesson: a whole solve
## fails: When a solve fails
You take off the blindfold and a few pieces are wrong. Find the picture that looks like your cube, and tap it. Solved pieces are grey.
Which pieces are wrong can differ on your cube. Look at how many there are and how they sit.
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
## next: What comes next
Do some more solves with OP first, until most of them succeed. Then these are the usual steps:
- **Review the memo.** Before you put on the blindfold, go through everything once more: first the corners, then the edges. If you get stuck, look at that pair again.
- **Collect letter pairs.** Save a word for every pair that comes up. After a while most of them are there, and memorizing gets faster.
- **M2 for edges.** It works like OP, but the swap is a single move. You can keep OP for the corners. Parity works differently: M2 has a parity algorithm of its own, and the M2 lesson explains it.
- **Orozco or 3-style for corners.** Orozco is only for corners and still solves one letter at a time, with commutators. 3-style solves two letters with one algorithm, and there is a set for edges too.
To see the lessons of a method in Learn, add it under “Learning” in Settings. When you solve with it, choose it under “Active methods”.
@link /learn/edge/m2 | Lesson: M2 edges
@link /learn/edge/m2?chapter=parity | Parity with M2
@link /learn/corner/orozco | Lesson: Orozco
@link /learn/corner/3style | Lesson: 3-style corners
@link /settings/learning | Settings: Learning
@link /settings/methods | Settings: Active methods
@link /pairs | Letter pairs
