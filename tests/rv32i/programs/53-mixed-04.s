lui s0, 1
lui t0, 495028
addi t0, t0, 436
lui t1, 216354
addi t1, t1, 1196
addi t2, zero, 32
sll x10, t0, t2
sra x11, t1, t2
andi x12, t1, -464
xori x13, t0, 490
addi x14, t1, 1002
sub x15, t0, t1
srai x16, x15, 21
slt x17, x16, t1
ori x18, t1, -10
or x19, t0, t1
slti x20, t0, 1831
srli x21, t1, 5
srl x22, x21, t2
sltu x23, t1, t0
add x24, t0, t1
slli x25, t1, 19
xor x26, x25, t1
and x27, t0, t1
sltiu x28, t1, 1423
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
