lui s0, 1
lui t0, 224035
addi t0, t0, -26
lui t1, 568569
addi t1, t1, 47
addi t2, zero, 63
sltiu x10, t0, -1962
srl x11, x10, t2
add x12, t0, t1
xori x13, t0, 713
slli x14, t0, 5
andi x15, t1, -374
srli x16, t1, 25
slt x17, x16, t1
or x18, t1, t0
and x19, x18, t1
sub x20, t0, t1
ori x21, x20, -1135
sltu x22, x21, t1
addi x23, x22, 935
sll x24, t0, t2
srai x25, t0, 31
slti x26, x25, -461
xor x27, t1, t0
sra x28, t1, t2
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 6(s0)
sh x17, 4(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
