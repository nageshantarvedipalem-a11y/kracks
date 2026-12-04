"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadEnv = loadEnv;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
function loadEnv() {
    const file = (0, node_path_1.resolve)(__dirname, "../../.env");
    try {
        for (const line of (0, node_fs_1.readFileSync)(file, "utf8").split(/\r?\n/)) {
            const match = line.match(/^([^#=]+)=(.*)$/);
            if (match && process.env[match[1]] === undefined)
                process.env[match[1]] = match[2];
        }
    }
    catch {
    }
}
//# sourceMappingURL=env.js.map