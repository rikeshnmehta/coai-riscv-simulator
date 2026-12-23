lui s0, 1
lui t0, 118596
addi t0, t0, -1298
lui t1, 177989
addi t1, t1, 909
addi t2, zero, 1
sub x10, t1, t0
sll x11, t1, t2
xori x12, t1, 1065
andi x13, t1, -701
slli x14, x13, 11
or x15, t0, t1
and x16, t0, t1
srai x17, t0, 11
ori x18, t1, -626
sltiu x19, t0, 898
xor x20, x19, t1
addi x21, x20, -559
slti x22, t1, 1348
add x23, x22, t1
srli x24, x23, 23
sltu x25, x24, t1
srl x26, t1, t2
sra x27, t1, t2
slt x28, t1, t0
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
