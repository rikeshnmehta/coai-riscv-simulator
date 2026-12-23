lui s0, 1
lui t0, 168966
addi t0, t0, 1925
lui t1, 548660
addi t1, t1, -1747
addi t2, zero, 63
srl x10, t1, t2
xori x11, t1, -1286
sra x12, t1, t2
xor x13, t1, t0
slti x14, t1, 1599
slli x15, x14, 6
addi x16, t0, 337
sub x17, t0, t1
sltu x18, t0, t1
or x19, x18, t1
sll x20, t0, t2
srli x21, x20, 23
srai x22, t1, 12
ori x23, x22, -1816
slt x24, x23, t1
andi x25, t1, -42
sltiu x26, x25, 1472
and x27, t1, t0
add x28, t1, t0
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
