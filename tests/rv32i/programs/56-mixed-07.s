lui s0, 1
lui t0, 679126
addi t0, t0, -813
lui t1, 828004
addi t1, t1, -1653
addi t2, zero, 1024
slt x10, t0, t1
srai x11, x10, 3
and x12, x11, t1
sltiu x13, x12, 1201
sll x14, t0, t2
slti x15, t0, -1667
addi x16, x15, -958
ori x17, t1, 1385
sltu x18, t0, t1
sub x19, x18, t1
xori x20, t0, 479
slli x21, x20, 11
srl x22, t0, t2
add x23, x22, t1
sra x24, x23, t2
andi x25, x24, -509
or x26, t1, t0
srli x27, t0, 4
xor x28, x27, t1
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
