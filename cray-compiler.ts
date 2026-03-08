import * as fs from 'fs';

export enum InstructionType {
    VLoad = 'VLoad',
    VStore = 'VStore',
    VAdd = 'VAdd',
    VMul = 'VMul',
    SLoad = 'SLoad',
    Halt = 'Halt'
}

export type Instruction =
    | { type: InstructionType.VLoad; dest: number; addr: number }
    | { type: InstructionType.VStore; src: number; addr: number }
    | { type: InstructionType.VAdd; dest: number; src1: number; src2: number }
    | { type: InstructionType.VMul; dest: number; src1: number; src2: number }
    | { type: InstructionType.SLoad; dest: number; val: number }
    | { type: InstructionType.Halt };

export class CrayCompiler {
    private instructions: any[] = [];

    vLoad(dest: number, addr: number) {
        this.instructions.push({ VLoad: { dest, addr } });
    }

    vStore(src: number, addr: number) {
        this.instructions.push({ VStore: { src, addr } });
    }

    vAdd(dest: number, src1: number, src2: number) {
        this.instructions.push({ VAdd: { dest, src1, src2 } });
    }

    vMul(dest: number, src1: number, src2: number) {
        this.instructions.push({ VMul: { dest, src1, src2 } });
    }

    sLoad(dest: number, val: number) {
        this.instructions.push({ SLoad: { dest, val } });
    }

    halt() {
        this.instructions.push("Halt");
    }

    emit(filePath: string) {
        fs.writeFileSync(filePath, JSON.stringify(this.instructions, null, 2));
        console.log(`Cray-IR emitted to ${filePath}`);
    }
}
