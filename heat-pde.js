const CrayCompiler = require('./compiler');

const compiler = new CrayCompiler();

/**
 * 1D Heat Diffusion Simulation (PDE)
 * T'i = Ti + alpha * (Ti-1 - 2*Ti + Ti+1)
 * 
 * Memory Layout:
 * mem[0..63]   : T (Current Temperature)
 * mem[64..127]  : T_left (Ti-1)
 * mem[128..191] : T_right (Ti+1)
 * mem[192..255] : T_next (T'i - scratchpad)
 * 
 * Constants:
 * S0: alpha (diffusion coefficient, e.g., 0.1)
 * S1: 2.0
 */

compiler.sLoad(0, 0.1); // alpha
compiler.sLoad(1, 2.0); // 2.0

// Load T, T_left, T_right
compiler.vLoad(0, 0);   // V0 = T
compiler.vLoad(1, 64);  // V1 = T_left
compiler.vLoad(2, 128); // V2 = T_right

// Calculate: -2 * Ti
compiler.vsMul(3, 0, 1); // V3 = 2 * T
compiler.vSub(4, 1, 3);  // V4 = T_left - (2 * T)
compiler.vAdd(5, 4, 2);  // V5 = (T_left - 2*T) + T_right

// Calculate: alpha * (V5)
compiler.vsMul(6, 5, 0); // V6 = alpha * Laplace(T)

// Update: T_next = Ti + V6
compiler.vAdd(7, 0, 6);  // V7 = T + delta_T

// Store result
compiler.vStore(7, 192); // Store T_next
compiler.halt();

compiler.emit('heat_pde.json');
