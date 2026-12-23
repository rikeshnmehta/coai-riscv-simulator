lui s0, 1
lui t0, 438263
addi t0, t0, -1953
lui t1, 75867
addi t1, t1, -754
addi t2, zero, 1024
addi x10, t1, 519
srl x11, t0, t2
srli x12, t1, 26
sltiu x13, t0, 1683
sltu x14, t1, t0
slti x15, t1, -1402
xor x16, t1, t0
sra x17, x16, t2
srai x18, t1, 28
ori x19, x18, 533
slli x20, x19, 28
or x21, t1, t0
slt x22, t0, t1
andi x23, t1, -1895
xori x24, t0, -899
and x25, x24, t1
sub x26, t0, t1
add x27, x26, t1
sll x28, x27, t2
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 7(s0)
sh x17, 6(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
