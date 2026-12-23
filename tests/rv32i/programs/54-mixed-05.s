lui s0, 1
lui t0, 535707
addi t0, t0, 889
lui t1, 60828
addi t1, t1, 1766
addi t2, zero, 33
and x10, t0, t1
andi x11, t0, -912
xori x12, x11, 1596
xor x13, t0, t1
addi x14, t0, -2034
sra x15, t0, t2
slti x16, t0, -283
add x17, t0, t1
ori x18, t0, 321
srli x19, t1, 12
srl x20, x19, t2
sltu x21, x20, t1
sltiu x22, x21, -371
srai x23, t0, 12
slli x24, t1, 19
or x25, t0, t1
slt x26, t1, t0
sub x27, t1, t0
sll x28, t0, t2
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 5(s0)
sh x17, 2(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
