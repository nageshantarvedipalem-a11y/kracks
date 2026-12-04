"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
const hash_wasm_1 = require("hash-wasm");
async function hashPassword(password) {
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    return (0, hash_wasm_1.argon2id)({
        password,
        salt,
        parallelism: 1,
        iterations: 2,
        memorySize: 19456,
        hashLength: 32,
        outputType: "encoded",
    });
}
async function verifyPassword(password, hash) {
    return (0, hash_wasm_1.argon2Verify)({ password, hash });
}
//# sourceMappingURL=password.js.map