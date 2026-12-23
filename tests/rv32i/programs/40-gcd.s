li a0, 48
li a1, 18
again: beq a0, a1, done
bltu a0, a1, smaller
sub a0, a0, a1
j again
smaller: sub a1, a1, a0
j again
done: nop
