const express = require('express');
const cors = require('cors');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const CrayCompiler = require('./compiler');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001;

// Endpoint to run a simulation
app.post('/api/simulate', (req, res) => {
    const { 
        initialData, 
        alpha, 
        iterations, 
        boundaryCondition, 
        cooling, 
        sourceIntensity, 
        sourcePosition,
        template, // 'HEAT', 'WAVE', 'BLAST', 'FALLOUT'
        yieldKt,
        windSpeed,
        windDirection
    } = req.body;
    
    // 1. Generate the Cray-IR program
    const compiler = new CrayCompiler();
    
    // Convert Wind to X/Y vectors (simplified)
    // direction is degrees (0 is North, 90 is East)
    const rad = (windDirection || 0) * (Math.PI / 180);
    const windX = (windSpeed || 0) * Math.sin(rad) * 0.1; // scale for stability
    const windY = (windSpeed || 0) * -Math.cos(rad) * 0.1;

    if (template === 'WAVE') {
        // Wave Equation: U_next = 2*U - U_prev + alpha * Laplace(U)
        compiler.sLoad(0, alpha || 0.1); // alpha is c^2 * dt^2 / dx^2
        compiler.sLoad(1, 2.0);
        
        compiler.vLoad(0, 0);   // V0 = U (current)
        compiler.vLoad(1, 64);  // V1 = U_left
        compiler.vLoad(2, 128); // V2 = U_right
        compiler.vLoad(3, 320); // V3 = U_prev
        
        // Laplace: U_left - 2*U + U_right
        compiler.vsMul(4, 0, 1); // V4 = 2*U
        compiler.vSub(5, 1, 4);  // V5 = U_left - 2U
        compiler.vAdd(6, 5, 2);  // V6 = Laplace
        
        // alpha * Laplace
        compiler.vsMul(4, 6, 0); // V4 = alpha * Laplace
        
        // 2*U - U_prev + alpha * Laplace
        compiler.vsMul(5, 0, 1); // V5 = 2*U
        compiler.vSub(6, 5, 3);  // V6 = 2*U - U_prev
        compiler.vAdd(7, 6, 4);  // V7 = U_next
        
        compiler.vStore(7, 192); // Store U_next
    } else if (template === 'CFD') {
        // Simplified 2D Fluid: Pressure Poisson Equation
        // P_next = P + alpha * Laplace(P) - source (Divergence of velocity)
        compiler.sLoad(0, alpha || 0.1); 
        compiler.sLoad(3, 4.0);
        
        compiler.vLoad(0, 0);   // P
        compiler.vLoad(1, 64);  // P_left
        compiler.vLoad(2, 128); // P_right
        compiler.vLoad(3, 256); // P_up
        compiler.vLoad(4, 320); // P_down
        
        compiler.vAdd(5, 1, 2);  // L+R
        compiler.vAdd(6, 3, 4);  // U+D
        compiler.vAdd(7, 5, 6);  // L+R+U+D
        compiler.vsMul(5, 0, 3); // 4P
        compiler.vSub(6, 7, 5);  // Laplace
        compiler.vsMul(7, 6, 0); // alpha * Laplace
        compiler.vAdd(7, 0, 7);  // P_next
        
        compiler.vStore(7, 192);
    } else if (template === 'FALLOUT') {
        // 2D Advection-Diffusion: Upwind Scheme
        // C_next = C + alpha*Laplace - windX*dC/dx - windY*dC/dy
        compiler.sLoad(0, alpha || 0.05);  // alpha
        compiler.sLoad(1, Math.abs(windX)); // |u|
        compiler.sLoad(2, Math.abs(windY)); // |v|
        compiler.sLoad(3, 4.0);
        
        compiler.vLoad(0, 0);   // C
        compiler.vLoad(1, 64);  // C_left
        compiler.vLoad(2, 128); // C_right
        compiler.vLoad(3, 256); // C_up
        compiler.vLoad(4, 320); // C_down
        
        // Laplace part: alpha * (L+R+U+D - 4C)
        compiler.vAdd(5, 1, 2);  // L+R
        compiler.vAdd(6, 3, 4);  // U+D
        compiler.vAdd(7, 5, 6);  // L+R+U+D
        compiler.vsMul(5, 0, 3); // 4C
        compiler.vSub(6, 7, 5);  // Laplace
        compiler.vsMul(7, 6, 0); // V7 = alpha * Laplace
        
        // Advection X part: -u * (C - C_left) if u > 0, -u * (C_right - C) if u < 0
        if (windX >= 0) {
            compiler.vSub(5, 0, 1); // C - L
        } else {
            compiler.vSub(5, 2, 0); // R - C
        }
        compiler.vsMul(6, 5, 1); // V6 = |u| * delta_x
        compiler.vSub(7, 7, 6);  // V7 = alpha*Laplace - u*delta_x
        
        // Advection Y part: -v * (C - C_up) if v > 0, -v * (C_down - C) if v < 0
        if (windY >= 0) {
            compiler.vSub(5, 0, 3); // C - U
        } else {
            compiler.vSub(5, 4, 0); // D - C
        }
        compiler.vsMul(6, 5, 2); // V6 = |v| * delta_y
        compiler.vSub(7, 7, 6);  // V7 = alpha*Laplace - u*delta_x - v*delta_y
        
        compiler.vAdd(7, 0, 7);  // C_next = C + (the rest)
        compiler.vStore(7, 192); // Result to mem[192]
    } else if (template === 'BLAST') {
        // Spherical Blast (Radial PDE): Tracking Pressure Front
        // P_next = P_curr + alpha * (P_left - 2*P_curr + P_right) / r^2
        compiler.sLoad(0, alpha || 0.1);
        compiler.sLoad(1, 2.0);
        compiler.vLoad(0, 0);   // Pressure
        compiler.vLoad(1, 64);  // Left (inbound)
        compiler.vLoad(2, 128); // Right (outbound)
        
        compiler.vsMul(3, 0, 1);
        compiler.vSub(4, 1, 3);
        compiler.vAdd(5, 4, 2);
        compiler.vsMul(6, 5, 0); // alpha * Laplace
        compiler.vAdd(7, 0, 6);  // P_next
        compiler.vStore(7, 192);
    } else {
        // Default: Heat Equation
        compiler.sLoad(0, alpha || 0.1);
        compiler.sLoad(1, 2.0);
        compiler.sLoad(2, cooling || 0.0);
        
        compiler.vLoad(0, 0);   // T
        compiler.vLoad(1, 64);  // T_left
        compiler.vLoad(2, 128); // T_right
        
        compiler.vsMul(3, 0, 1);
        compiler.vSub(4, 1, 3);
        compiler.vAdd(5, 4, 2);
        
        compiler.vsMul(6, 5, 0);
        compiler.vAdd(7, 0, 6);
        
        compiler.vsMul(6, 0, 2);
        compiler.vSub(7, 7, 6);
        
        compiler.vLoad(4, 256);
        compiler.vAdd(7, 7, 4);
        
        compiler.vStore(7, 192);
    }
    
    compiler.halt();
    
    const programPath = path.join(__dirname, 'ui_program.json');
    compiler.emit(programPath);

    // 2. Run simulation iteratively
    let currentData = [...initialData];
    let prevData = [...initialData]; // Used for Wave
    if (currentData.length < 64) {
        currentData = currentData.concat(new Array(64 - currentData.length).fill(0));
        prevData = [...currentData];
    }

    // Prepare Source Vector
    const sourceVector = new Array(64).fill(0);
    if (template === 'BLAST') {
        // Use yield to set the initial blast energy at center
        sourceVector[0] = (yieldKt || 100) * 10; 
    } else if (sourceIntensity && sourcePosition !== undefined) {
        sourceVector[sourcePosition] = sourceIntensity;
    }

    const history = [ [...currentData] ];
    const vRegistersHistory = [];
    const sRegistersHistory = [];
    const metricsHistory = [];

    for (let step = 0; step < (iterations || 10); step++) {
        // Prepare memory for Rust VM
        const mem = new Array(1024).fill(0);

        // Apply Boundary Conditions & Neighbor Mapping
        if (template === 'FALLOUT' || template === 'CFD') {
            // 2D Grid (8x8)
            for (let i = 0; i < 8; i++) {
                for (let j = 0; j < 8; j++) {
                    const k = i * 8 + j;
                    mem[k] = currentData[k];
                    // Left (64..127)
                    mem[64 + k] = (j > 0) ? currentData[k - 1] : 0;
                    // Right (128..191)
                    mem[128 + k] = (j < 7) ? currentData[k + 1] : 0;
                    // Up (256..319)
                    mem[256 + k] = (i > 0) ? currentData[k - 8] : 0;
                    // Down (320..383)
                    mem[320 + k] = (i < 7) ? currentData[k + 8] : 0;
                }
            }
        } else {
            // 1D (Heat, Wave, Blast)
            for (let i = 0; i < 64; i++) {
                mem[i] = currentData[i];
                mem[256 + i] = sourceVector[i];
                mem[320 + i] = prevData[i];
            }

            if (boundaryCondition === 'CYCLIC') {
                for (let i = 0; i < 64; i++) {
                    mem[64 + i] = (i === 0) ? currentData[63] : currentData[i-1];
                    mem[128 + i] = (i === 63) ? currentData[0] : currentData[i+1];
                }
            } else if (boundaryCondition === 'INSULATED') {
                for (let i = 0; i < 64; i++) {
                    mem[64 + i] = (i === 0) ? currentData[0] : currentData[i-1];
                    mem[128 + i] = (i === 63) ? currentData[63] : currentData[i+1];
                }
            } else {
                for (let i = 0; i < 64; i++) {
                    mem[64 + i] = (i === 0) ? 0 : currentData[i-1];
                    mem[128 + i] = (i === 63) ? 0 : currentData[i+1];
                }
            }
        }
        
        fs.writeFileSync('vm_mem_in.json', JSON.stringify(mem));
        
        try {
            // Execute Rust VM
            execSync(`cargo run -- ui_program.json vm_mem_in.json`, { encoding: 'utf8', stdio: 'pipe' });
            
            // Read result from vm_mem_out.json
            if (!fs.existsSync('vm_mem_out.json')) {
                throw new Error("vm_mem_out.json not generated by Rust core");
            }
            const vmState = JSON.parse(fs.readFileSync('vm_mem_out.json', 'utf8'));
            
            // Safety: Handle both old array format and new VMState object format
            const memory = Array.isArray(vmState) ? vmState : (vmState.memory || []);
            const nextData = memory.slice(192, 256);
            
            if (vmState.v_registers) vRegistersHistory.push(vmState.v_registers);
            if (vmState.s_registers) sRegistersHistory.push(vmState.s_registers);
            if (vmState.fp_ops !== undefined) {
                metricsHistory.push({
                    fp_ops: vmState.fp_ops,
                    bytes_accessed: vmState.bytes_accessed,
                    execution_time_us: vmState.execution_time_us
                });
            }

            prevData = [...currentData]; 
            currentData = [...nextData]; 
            history.push([...currentData]);
        } catch (e) {
            console.error("VM Execution failed:", e.message);
            break;
        }
    }

    res.json({ 
        history, 
        vRegisters: vRegistersHistory, 
        sRegisters: sRegistersHistory,
        program: compiler.instructions,
        metrics: metricsHistory,
        status: history.length > (iterations || 10) ? "SUCCESS" : "INTERRUPTED"
    });
});

// NEW ENDPOINT for Weather data
app.get('/api/weather', async (req, res) => {
    const { lat, lon } = req.query;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    
    if (!apiKey) {
        // Fallback for testing/POC if no key provided
        return res.json({ wind_speed: 15, wind_deg: 225 }); // SW wind
    }
    
    try {
        const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
        const data = await response.json();
        res.json({
            wind_speed: data.wind?.speed || 0,
            wind_deg: data.wind?.deg || 0
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.listen(PORT, () => {
    console.log(`Cray Smelter Backend running on http://localhost:${PORT}`);
});
