"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimit = rateLimit;
const common_1 = require("@nestjs/common");
const buckets = new Map();
function rateLimit(key, limit, windowMs) {
    const now = Date.now();
    const current = buckets.get(key);
    if (!current || current.reset < now) {
        buckets.set(key, { count: 1, reset: now + windowMs });
        return;
    }
    current.count += 1;
    if (current.count > limit) {
        throw new common_1.HttpException("Too many attempts. Wait a moment and try again.", 429);
    }
}
//# sourceMappingURL=rate-limit.js.map