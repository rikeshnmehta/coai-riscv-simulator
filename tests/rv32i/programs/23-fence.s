lui t0, 1
li a0, 37
sw a0, 0(t0)
fence
lw a1, 0(t0)
fence rw, rw
add a2, a1, a0
