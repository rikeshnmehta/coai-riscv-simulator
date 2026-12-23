lui t0, 1
loop: lbu t1, 0(t0)
beq t1, zero, end
addi a0, a0, 1
addi t0, t0, 1
j loop
end: sb a0, 1(t0)
.data
.asciz "RV32I"
