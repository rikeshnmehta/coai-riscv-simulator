lui t0, 1
li t1, 0x11228001
sh t1, 2(t0)
lw a0, 0(t0)
sh t1, 0(t0)
lw a1, 0(t0)
lh a2, 2(t0)
lhu a3, 2(t0)
.data
.word 0xabcdef01, 0x12345678
