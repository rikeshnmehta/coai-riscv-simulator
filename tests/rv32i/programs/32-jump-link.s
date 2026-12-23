jal t0, target
li a0, -1
target: mv a0, t0
jal zero, finish
addi a0, a0, -1
finish: addi a1, a0, 4
