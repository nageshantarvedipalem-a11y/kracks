"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SELLER_TRANSITIONS = void 0;
exports.canTransition = canTransition;
exports.customerMayCancel = customerMayCancel;
exports.deriveParentStatus = deriveParentStatus;
exports.SELLER_TRANSITIONS = {
    PENDING_PAYMENT: [],
    PLACED: ["ACCEPTED", "REJECTED_BY_SELLER"],
    ACCEPTED: ["PACKED", "CANCELLED"],
    PACKED: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["OUT_FOR_DELIVERY"],
    OUT_FOR_DELIVERY: ["DELIVERED"],
    DELIVERED: ["RETURN_REQUESTED"],
    RETURN_REQUESTED: ["RETURN_APPROVED", "DELIVERED"],
    RETURN_APPROVED: ["RETURNED"],
    RETURNED: ["REFUNDED"],
    REJECTED_BY_SELLER: [],
    CANCELLED: [],
    REFUNDED: [],
};
const CANCELLED_LIKE = new Set(["CANCELLED", "REJECTED_BY_SELLER", "EXPIRED"]);
const SHIPPED_OR_LATER = new Set([
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "RETURN_REQUESTED",
    "RETURN_APPROVED",
    "RETURNED",
    "REFUNDED",
]);
const RETURN_LIKE = new Set(["RETURN_REQUESTED", "RETURN_APPROVED", "RETURNED", "REFUNDED"]);
const DELIVERED_LIKE = new Set(["DELIVERED", ...RETURN_LIKE]);
function canTransition(from, to) {
    return (exports.SELLER_TRANSITIONS[from] ?? []).includes(to);
}
function customerMayCancel(status) {
    return status === "PENDING_PAYMENT" || status === "PLACED" || status === "ACCEPTED" || status === "PACKED";
}
function deriveParentStatus(statuses) {
    if (statuses.length === 0)
        return "PENDING_PAYMENT";
    const active = statuses.filter((status) => !CANCELLED_LIKE.has(status));
    if (active.length === 0) {
        return statuses.every((status) => status === "EXPIRED") ? "EXPIRED" : "CANCELLED";
    }
    if (active.every((status) => status === "PENDING_PAYMENT"))
        return "PENDING_PAYMENT";
    if (active.every((status) => DELIVERED_LIKE.has(status))) {
        return active.some((status) => RETURN_LIKE.has(status)) ? "RETURN_IN_PROGRESS" : "DELIVERED";
    }
    const shipped = active.filter((status) => SHIPPED_OR_LATER.has(status));
    if (shipped.length === active.length)
        return "SHIPPED";
    if (shipped.length > 0)
        return "PARTIALLY_SHIPPED";
    if (active.some((status) => status === "ACCEPTED" || status === "PACKED"))
        return "PROCESSING";
    return "CONFIRMED";
}
//# sourceMappingURL=state-machine.js.map