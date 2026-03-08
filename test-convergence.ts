import { CrayCompiler } from './cray-compiler';

const compiler = new CrayCompiler();

// Simulation of a simple vector convergence task
// V0 = Vector 1 (data)
// V1 = Vector 2 (data)
// V2 = Result of addition
// V3 = Result of multiplication (V2 * V1)

// Let's assume some data is pre-loaded in memory at addr 0 and 64
// We can't really "pre-load" easily yet without a way to set memory.
// I'll add a 'SLoad' for memory in the VM later if needed,
// but for now let's just emit the instructions.

compiler.vLoad(0, 0);   // V0 = mem[0..63]
compiler.vLoad(1, 64);  // V1 = mem[64..127]
compiler.vAdd(2, 0, 1); // V2 = V0 + V1
compiler.vMul(3, 2, 1); // V3 = V2 * V1
compiler.vStore(3, 128); // Store result to mem[128..191]
compiler.halt();

compiler.emit('convergence_program.json');
