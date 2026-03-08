const CrayCompiler = require('./compiler');

const compiler = new CrayCompiler();

// Newton-Raphson for Square Root: x_{n+1} = 0.5 * (x_n + S / x_n)
// We'll calculate sqrt(S) for a vector S
// S is in mem[0..63]
// Initial guess x0 = S in mem[64..127]

// Load constants
compiler.sLoad(0, 0.5); // S0 = 0.5

// Load S and initial guess x0
compiler.vLoad(0, 0);  // V0 = S
compiler.vLoad(1, 64); // V1 = x (initial guess)

// Iteration 1
compiler.vDiv(2, 0, 1);  // V2 = S / x
compiler.vAdd(2, 1, 2);  // V2 = x + (S / x)
compiler.vsMul(1, 2, 0); // V1 = 0.5 * V2 (new x)

// Iteration 2
compiler.vDiv(2, 0, 1);  // V2 = S / x
compiler.vAdd(2, 1, 2);  // V2 = x + (S / x)
compiler.vsMul(1, 2, 0); // V1 = 0.5 * V2 (new x)

// Iteration 3
compiler.vDiv(2, 0, 1);  // V2 = S / x
compiler.vAdd(2, 1, 2);  // V2 = x + (S / x)
compiler.vsMul(1, 2, 0); // V1 = 0.5 * V2 (new x)

// Iteration 4
compiler.vDiv(2, 0, 1);
compiler.vAdd(2, 1, 2);
compiler.vsMul(1, 2, 0);

// Iteration 5
compiler.vDiv(2, 0, 1);
compiler.vAdd(2, 1, 2);
compiler.vsMul(1, 2, 0);

// Store final x
compiler.vStore(1, 128); // Result in mem[128..191]
compiler.halt();

compiler.emit('sqrt_convergence.json');
