const fs = require('fs');

class CrayCompiler {
    constructor() {
        this.instructions = [];
    }

    vLoad(dest, addr) { this.instructions.push({ VLoad: { dest, addr } }); }
    vStore(src, addr) { this.instructions.push({ VStore: { src, addr } }); }
    vAdd(dest, src1, src2) { this.instructions.push({ VAdd: { dest, src1, src2 } }); }
    vSub(dest, src1, src2) { this.instructions.push({ VSub: { dest, src1, src2 } }); }
    vMul(dest, src1, src2) { this.instructions.push({ VMul: { dest, src1, src2 } }); }
    vDiv(dest, src1, src2) { this.instructions.push({ VDiv: { dest, src1, src2 } }); }

    sLoad(dest, val) { this.instructions.push({ SLoad: { dest, val } }); }

    vsAdd(dest, src1, scalar_idx) { this.instructions.push({ VSAdd: { dest, src1, scalar_idx } }); }
    vsMul(dest, src1, scalar_idx) { this.instructions.push({ VSMul: { dest, src1, scalar_idx } }); }
    vsSub(dest, src1, scalar_idx) { this.instructions.push({ VSSub: { dest, src1, scalar_idx } }); }
    vsDiv(dest, src1, scalar_idx) { this.instructions.push({ VSDiv: { dest, src1, scalar_idx } }); }

    halt() { this.instructions.push("Halt"); }

    emit(filePath) {
        fs.writeFileSync(filePath, JSON.stringify(this.instructions, null, 2));
        console.log(`Cray-IR emitted to ${filePath}`);
    }
}

module.exports = CrayCompiler;
