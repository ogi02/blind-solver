## pieces: What changes
On a big cube you still memorize letters, and solve one piece at a time from a buffer. But there are more types of pieces, and each type has its own letters, its own memo and its own method.
**On a 4x4 and a 5x5**
- **8 corners**, as on a 3x3.
- **24 wings**: two on every edge, side by side.
- **24 x-centers**: four on every face, next to the corners.

**Only on a 5x5**
- **12 middle edges**: one on every edge, between its two wings.
- **24 +-centers**: four on every face, between the x-centers, in the shape of a plus.
- **6 fixed centers**: one in the middle of every face. As on a 3x3, you do not solve them.
---
**Centers of one colour are interchangeable.** The four x-centers of a colour look the same, and so do the four +-centers. A piece can go to any place of its colour, so there is often more than one right memo.
---
A 4x4 has no fixed centers. Which colour belongs to which face depends on how you held the cube for the scramble, so keep holding it that way.
## four: The 4x4
**Pieces and methods**
- **Corners:** the method that you use on a 3x3, with the same letters.
- **Wings:** r2, which works like M2.
- **x-centers:** U2, which works like M2 too, with `U2` as the swap.
---
**Order**
What you memorized last, you generally solve first, because it is still fresh. The order is a matter of personal preference, with one exception. The x-centers have to be solved before:
- the parity algorithm of the wings
- the corners, if you use OP for them or if the number of corner letters is odd

Both move centers of the U face among themselves. If the x-centers are solved, you do not see any difference. If not, your memo for them is no longer right.
---
**Parity**
The wings have a parity of their own, and so do the corners. Either one can be odd without the other.
- **x-centers:** no real parity, because they are interchangeable. If the number of letters is odd, you just add one.
- **Wings:** r2 has a parity algorithm, which comes right after the last wing.
- **Corners:** what an odd number leaves depends on your method.
---
**An odd number of corner letters**
With OP corners, every Y-perm also swaps UB and UL. On a 4x4 those are two wings each. After an odd number of letters they stay swapped, and this algorithm, right after the corners, swaps them back:
`U2 R U R' U' r2 U2 r2 Uw2 r2 Uw2 U' R U' R' U2`
You can also take the swap into the wing memo, and need no algorithm. Trace the corners first. If the number of letters is odd, trace the wings as if {wing:A} and {wing:D} had changed places, and {wing:Q} and {wing:E} too. If one of these four wings is in its place, it counts as unsolved now. Solve the wings before the corners, and the Y-perms put them right.
With Orozco or 3-style corners, an odd number leaves UBR and UFR swapped: the parity algorithm that you know from OP, `R U R' F' R U2 R' U2 R' F R U R U2 R' U'`, swaps them back, but also swaps UB and UL, so the algorithm above comes after it.
## five: The 5x5
**Pieces and methods**
- **Corners, wings and x-centers:** as on a 4x4, with your 3x3 method for the corners, r2 for the wings and U2 for the x-centers.
- **+-centers:** U2 again, with letters and setups of their own.
- **Middle edges:** M2, as on a 3x3. `M` turns only the middle slice. OP for edges does not work on a 5x5, because the T-perm moves wings too. Some 3-style algorithms for edges do not work either, because they move +-centers to other faces.
---
**Order**
Here too, you generally solve first what you memorized last, and the order is a matter of personal preference, with one exception. All centers have to be solved before:
- the parity algorithm of the wings
- the corners, if you use OP for them or if the number of corner letters is odd
- the middle edges (only the +-centers), because some algorithms of M2 move them

All of these move centers of one colour among themselves, which you only see if the centers are not solved yet.
---
**Parity**
- **Centers:** no real parity. If the number of letters is odd, you add one, for each of the two types.
- **Wings:** a parity of their own, with the parity algorithm of r2.
- **Middle edges and corners:** their parity comes together, as on a 3x3. Solve them as you do there with M2: the middle edges, the parity algorithm of M2, then the corners.
---
**An odd number of corner letters**
With OP corners, the odd number of Y-perms swaps UB and UL, a middle edge and two wings each. The parity algorithm of M2 makes up for the middle edges, but not for the wings. They need this algorithm, right after the corners:
`U2 R U R' U' Rw2 F2 U2 r2 U2 F2 Rw2 U R U' R' U2`
Here too, you can take the swap into the wing memo instead. Trace the wings as if {wing:A} and {wing:D} had changed places, and {wing:Q} and {wing:E} too, and solve them before the corners. If one of these four wings is in its place, it counts as unsolved.
With Orozco or 3-style corners, an odd number leaves UBR and UFR swapped, and the middle edges at UB and UL: the parity algorithm of OP swaps them all back, as on a 3x3, but also swaps the wings at UB and UL, so the algorithm above comes after it.
## start: Where to start
Both r2 and U2 work like M2: a setup, a swap of one move, and the undoing. If you do not know M2 yet, learn it on a 3x3 first. On a 5x5 you also need it for the middle edges.
@link /learn/edge/m2 | Lesson: M2 edges
---
**First the 4x4**
Almost everything that you learn for it, you also need on a 5x5.
- **r2 for the wings** is the easiest to begin with, because you memorize as on a 3x3.
- **U2 for the x-centers** comes next. What is new is that you memorize by colour.
@link /learn/wing/r2 | Lesson: r2 wings
@link /learn/xcenter/u2 | Lesson: U2 x-centers
With these two and your corners you can solve a whole 4x4.
---
**Then the 5x5**
The +-centers are new, and work like the x-centers. After an odd number of corner letters, the algorithm for the wings is a different one.
@link /learn/tcenter/u2 | Lesson: U2 +-centers
---
To see these lessons in Learn, and their algorithms in Train, choose the methods under “Active methods” in Settings.
@link /settings | Settings
