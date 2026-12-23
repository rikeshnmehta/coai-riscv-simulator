lui s0, 1
lui t0, 970996
addi t0, t0, 1010
lui t1, 560221
addi t1, t1, -914
addi t2, zero, 0
sll x10, t0, t2
xor x11, t0, t1
slli x12, t0, 8
and x13, x12, t1
or x14, x13, t1
andi x15, t0, 1094
ori x16, x15, -1216
sltu x17, t1, t0
srli x18, t0, 14
xori x19, x18, 1407
srl x20, t0, t2
srai x21, t1, 13
sub x22, t1, t0
sra x23, t1, t2
sltiu x24, t1, -1695
slti x25, t0, -2005
addi x26, t1, -1600
add x27, t1, t0
slt x28, t1, t0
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
