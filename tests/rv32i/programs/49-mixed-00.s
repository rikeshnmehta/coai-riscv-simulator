lui s0, 1
lui t0, 807917
addi t0, t0, 1397
lui t1, 84901
addi t1, t1, 73
addi t2, zero, -1
sub x10, t1, t0
xori x11, t0, -1444
andi x12, x11, 656
slti x13, t1, -1224
addi x14, t1, 1508
add x15, t1, t0
sltu x16, x15, t1
srai x17, x16, 13
and x18, x17, t1
xor x19, t1, t0
srl x20, t1, t2
or x21, x20, t1
srli x22, t1, 3
slt x23, x22, t1
sll x24, t0, t2
sra x25, t0, t2
ori x26, x25, 1219
sltiu x27, x26, -2039
slli x28, x27, 31
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 0(s0)
sh x17, 0(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
