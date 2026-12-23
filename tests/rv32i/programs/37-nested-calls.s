lui sp, 1
addi sp, sp, 32
li a0, 6
jal ra, outer
j done
outer: addi sp, sp, -4
sw ra, 0(sp)
jal ra, inner
lw ra, 0(sp)
addi sp, sp, 4
addi a0, a0, 1
ret
inner: slli a0, a0, 1
ret
done: mv a1, sp
