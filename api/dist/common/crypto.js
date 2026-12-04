"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sha256 = sha256;
exports.randomToken = randomToken;
exports.encryptSecret = encryptSecret;
exports.decryptSecret = decryptSecret;
exports.maskAccount = maskAccount;
const node_crypto_1 = require("node:crypto");
function sha256(value) {
    return (0, node_crypto_1.createHash)("sha256").update(value).digest("hex");
}
function randomToken(bytes = 32) {
    return (0, node_crypto_1.randomBytes)(bytes).toString("hex");
}
function keyBytes() {
    const raw = process.env.BANK_ENCRYPTION_KEY || "";
    if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
        throw new Error("BANK_ENCRYPTION_KEY must be 64 hex characters");
    }
    return Buffer.from(raw, "hex");
}
function encryptSecret(plain) {
    const iv = (0, node_crypto_1.randomBytes)(12);
    const cipher = (0, node_crypto_1.createCipheriv)("aes-256-gcm", keyBytes(), iv);
    const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}
function decryptSecret(payload) {
    const [ivHex, tagHex, dataHex] = payload.split(":");
    const decipher = (0, node_crypto_1.createDecipheriv)("aes-256-gcm", keyBytes(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}
function maskAccount(accountNumber) {
    return `•••• ${accountNumber.slice(-4)}`;
}
//# sourceMappingURL=crypto.js.map