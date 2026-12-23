lui t0, 1
li t1, 0x7abcde80
sb t1, 1(t0)
lw a0, 0(t0)
sb zero, 3(t0)
lw a1, 0(t0)
lb a2, 1(t0)
lbu a3, 1(t0)
.data
.word 0xdeadbeef, 0x12345678
