lui s0, 1
lui t0, 281782
addi t0, t0, -1532
lui t1, 534918
addi t1, t1, -1083
addi t2, zero, 0
srl x10, t1, t2
andi x11, t0, -1866
and x12, t0, t1
srli x13, x12, 0
xor x14, t1, t0
xori x15, x14, -274
slt x16, t1, t0
addi x17, x16, -1811
sra x18, x17, t2
sltu x19, t0, t1
add x20, t1, t0
sll x21, t1, t2
sub x22, x21, t1
or x23, t0, t1
slli x24, t1, 14
ori x25, x24, -256
srai x26, t1, 18
slti x27, t0, 1361
sltiu x28, x27, -1229
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 1(s0)
sh x17, 2(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
