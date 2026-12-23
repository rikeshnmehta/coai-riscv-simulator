lui s0, 1
lui t0, 68335
addi t0, t0, 1465
lui t1, 1012005
addi t1, t1, -1927
addi t2, zero, 1
and x10, t0, t1
or x11, t1, t0
srai x12, t1, 26
andi x13, t1, 100
xori x14, t1, -618
srli x15, x14, 19
sra x16, x15, t2
sub x17, t1, t0
slt x18, t0, t1
sll x19, t1, t2
slli x20, t0, 28
add x21, x20, t1
xor x22, t1, t0
ori x23, t0, -2015
addi x24, t0, -951
srl x25, t0, t2
sltiu x26, t1, 951
slti x27, t0, 527
sltu x28, x27, t1
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 2(s0)
sh x17, 4(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
