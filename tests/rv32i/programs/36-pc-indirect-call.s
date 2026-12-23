li a0, 5
auipc t0, 0
jalr ra, 16(t0)
mv a1, ra
j done
twice: add a0, a0, a0
ret
done: nop
