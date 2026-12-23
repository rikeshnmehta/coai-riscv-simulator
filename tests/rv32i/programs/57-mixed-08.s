lui s0, 1
lui t0, 475436
addi t0, t0, 986
lui t1, 787206
addi t1, t1, -1014
addi t2, zero, -1
slli x10, t1, 14
sra x11, t0, t2
sltiu x12, x11, 137
srli x13, x12, 26
slt x14, t1, t0
addi x15, t1, -1117
andi x16, x15, 68
xori x17, t0, -1532
sll x18, t1, t2
add x19, x18, t1
srai x20, t1, 6
slti x21, x20, -1573
srl x22, t1, t2
ori x23, t0, -1344
or x24, t1, t0
and x25, x24, t1
xor x26, x25, t1
sub x27, t0, t1
sltu x28, x27, t1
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
