"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inclusiveTax = inclusiveTax;
exports.commissionOn = commissionOn;
exports.allocatePaise = allocatePaise;
exports.formatInr = formatInr;
function inclusiveTax(amountPaise, gstBps) {
    if (amountPaise <= 0 || gstBps <= 0)
        return 0;
    return Math.round((amountPaise * gstBps) / (10000 + gstBps));
}
function commissionOn(amountPaise, rateBps) {
    if (amountPaise <= 0 || rateBps <= 0)
        return 0;
    return Math.round((amountPaise * rateBps) / 10000);
}
function allocatePaise(total, weights) {
    if (total <= 0 || weights.length === 0)
        return weights.map(() => 0);
    const sum = weights.reduce((acc, value) => acc + value, 0);
    if (sum <= 0)
        return weights.map(() => 0);
    const shares = weights.map((weight) => Math.floor((total * weight) / sum));
    let leftover = total - shares.reduce((acc, value) => acc + value, 0);
    for (let index = 0; leftover > 0; index += 1, leftover -= 1) {
        shares[index % shares.length] += 1;
    }
    return shares;
}
function formatInr(paise) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(paise / 100);
}
//# sourceMappingURL=money.js.map