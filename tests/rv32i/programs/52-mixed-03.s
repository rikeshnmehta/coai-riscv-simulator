lui s0, 1
lui t0, 499047
addi t0, t0, -980
lui t1, 775852
addi t1, t1, 1835
addi t2, zero, 31
sltu x10, t0, t1
slli x11, t1, 0
srli x12, x11, 4
slti x13, t0, -1698
sub x14, t1, t0
slt x15, t0, t1
andi x16, t1, 1824
addi x17, x16, 1127
sra x18, x17, t2
xori x19, t1, 1187
sll x20, x19, t2
ori x21, x20, 1594
or x22, t0, t1
srl x23, t1, t2
and x24, t0, t1
sltiu x25, t0, -935
add x26, t1, t0
xor x27, t0, t1
srai x28, t1, 27
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 3(s0)
sh x17, 6(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
