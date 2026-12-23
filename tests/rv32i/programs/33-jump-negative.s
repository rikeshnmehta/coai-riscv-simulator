j call
fn: addi a0, a0, 7
ret
call: jal ra, fn
mv a1, ra
nop
