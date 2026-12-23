lui s0, 1
lui t0, 995246
addi t0, t0, 155
lui t1, 733553
addi t1, t1, -880
addi t2, zero, 32
xor x10, t1, t0
slli x11, t0, 3
sltu x12, x11, t1
xori x13, t0, -1437
sub x14, x13, t1
slti x15, x14, 712
slt x16, x15, t1
srli x17, t1, 5
srl x18, t0, t2
or x19, t0, t1
sra x20, x19, t2
sll x21, x20, t2
srai x22, t0, 5
addi x23, t1, 1587
and x24, t0, t1
sltiu x25, x24, 1418
andi x26, t0, 512
add x27, x26, t1
ori x28, x27, -709
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 4(s0)
sh x17, 0(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
