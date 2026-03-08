use serde::{Deserialize, Serialize};
use std::fs;

pub const VECTOR_LENGTH: usize = 64;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VectorRegister {
    pub data: Vec<f64>,
}

impl Default for VectorRegister {
    fn default() -> Self {
        Self {
            data: vec![0.0; VECTOR_LENGTH],
        }
    }
}

#[derive(Serialize, Deserialize, Debug)]
pub enum Instruction {
    VLoad { dest: usize, addr: usize },
    VStore { src: usize, addr: usize },
    VAdd { dest: usize, src1: usize, src2: usize },
    VSub { dest: usize, src1: usize, src2: usize },
    VMul { dest: usize, src1: usize, src2: usize },
    VDiv { dest: usize, src1: usize, src2: usize },
    SLoad { dest: usize, val: f64 },
    VSAdd { dest: usize, src1: usize, scalar_idx: usize },
    VSMul { dest: usize, src1: usize, scalar_idx: usize },
    VSSub { dest: usize, src1: usize, scalar_idx: usize },
    VSDiv { dest: usize, src1: usize, scalar_idx: usize },
    Halt,
}

pub struct CrayVM {
    pub v: [VectorRegister; 8],
    pub s: [f64; 8],
    pub a: [u64; 8],
    pub memory: Vec<f64>,
}

impl CrayVM {
    pub fn new(mem_size: usize) -> Self {
        Self {
            v: [
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
                VectorRegister::default(),
            ],
            s: [0.0; 8],
            a: [0; 8],
            memory: vec![0.0; mem_size],
        }
    }

    pub fn run(&mut self, program: &[Instruction]) {
        for instr in program {
            match instr {
                Instruction::VLoad { dest, addr } => {
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.memory[*addr + i];
                    }
                }
                Instruction::VStore { src, addr } => {
                    for i in 0..VECTOR_LENGTH {
                        self.memory[*addr + i] = self.v[*src].data[i];
                    }
                }
                Instruction::VAdd { dest, src1, src2 } => {
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] + self.v[*src2].data[i];
                    }
                }
                Instruction::VSub { dest, src1, src2 } => {
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] - self.v[*src2].data[i];
                    }
                }
                Instruction::VMul { dest, src1, src2 } => {
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] * self.v[*src2].data[i];
                    }
                }
                Instruction::VDiv { dest, src1, src2 } => {
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] / self.v[*src2].data[i];
                    }
                }
                Instruction::SLoad { dest, val } => {
                    self.s[*dest] = *val;
                }
                Instruction::VSAdd { dest, src1, scalar_idx } => {
                    let s_val = self.s[*scalar_idx];
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] + s_val;
                    }
                }
                Instruction::VSMul { dest, src1, scalar_idx } => {
                    let s_val = self.s[*scalar_idx];
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] * s_val;
                    }
                }
                Instruction::VSSub { dest, src1, scalar_idx } => {
                    let s_val = self.s[*scalar_idx];
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] - s_val;
                    }
                }
                Instruction::VSDiv { dest, src1, scalar_idx } => {
                    let s_val = self.s[*scalar_idx];
                    for i in 0..VECTOR_LENGTH {
                        self.v[*dest].data[i] = self.v[*src1].data[i] / s_val;
                    }
                }
                Instruction::Halt => break,
            }
        }
    }
}

#[derive(Serialize, Deserialize)]
pub struct VMState {
    pub memory: Vec<f64>,
    pub v_registers: Vec<Vec<f64>>,
    pub s_registers: Vec<f64>,
    pub fp_ops: u64,
    pub bytes_accessed: u64,
    pub execution_time_us: u64,
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() < 2 {
        println!("Usage: cray-smelter <program.json> [memory_in.json]");
        return;
    }

    let program_path = &args[1];
    let program_json = fs::read_to_string(program_path).expect("Failed to read program file");
    let program: Vec<Instruction> = serde_json::from_str(&program_json).expect("Failed to parse program");

    let mut vm = CrayVM::new(1024); 

    if args.len() > 2 {
        let mem_in_path = &args[2];
        let mem_json = fs::read_to_string(mem_in_path).expect("Failed to read memory file");
        let external_mem: Vec<f64> = serde_json::from_str(&mem_json).expect("Failed to parse memory");
        for (i, val) in external_mem.iter().enumerate() {
            if i < vm.memory.len() {
                vm.memory[i] = *val;
            }
        }
    }

    let start = std::time::Instant::now();
    vm.run(&program);
    let duration = start.elapsed();

    // Calculate metrics
    let mut fp_ops = 0u64;
    let mut bytes_accessed = 0u64;
    for instr in &program {
        match instr {
            Instruction::VAdd { .. } | Instruction::VSub { .. } | Instruction::VMul { .. } | Instruction::VDiv { .. } |
            Instruction::VSAdd { .. } | Instruction::VSMul { .. } | Instruction::VSSub { .. } | Instruction::VSDiv { .. } => {
                fp_ops += 64;
            }
            Instruction::VLoad { .. } | Instruction::VStore { .. } => {
                bytes_accessed += 64 * 8;
            }
            _ => {}
        }
    }

    // Write final state to file for UI to consume
    let state = VMState {
        memory: vm.memory.clone(),
        v_registers: vm.v.iter().map(|r| r.data.clone()).collect(),
        s_registers: vm.s.to_vec(),
        fp_ops,
        bytes_accessed,
        execution_time_us: duration.as_micros() as u64,
    };
    
    let state_json = serde_json::to_string(&state).expect("Failed to serialize state");
    fs::write("vm_mem_out.json", state_json).expect("Failed to write state output");

    println!("Cray Smelter Core: Pass complete in {}µs.", duration.as_micros());
}
