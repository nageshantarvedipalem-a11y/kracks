"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadSettings = loadSettings;
exports.deliveryRuleFor = deliveryRuleFor;
const DEFAULTS = {
    defaultCommissionBps: 1000,
    gstBps: 500,
    returnWindowDays: 7,
    pointValuePaise: 10,
    pointsPerHundredRupees: 1,
    rewardCapBps: 2000,
    reservationMinutes: 15,
    referralPoints: 100,
    referralWelcomePoints: 0,
    rewardsEnabled: 1,
    rewardsExpiryDays: 0,
};
async function loadSettings(prisma) {
    const rows = await prisma.appSetting.findMany();
    const settings = { ...DEFAULTS };
    for (const row of rows) {
        if (row.key in settings) {
            const value = row.value;
            if (typeof value === "number")
                settings[row.key] = value;
        }
    }
    return settings;
}
async function deliveryRuleFor(prisma, pincode) {
    if (pincode) {
        const exact = await prisma.deliveryRule.findUnique({ where: { pincode } });
        if (exact)
            return exact;
    }
    return prisma.deliveryRule.findUnique({ where: { pincode: "*" } });
}
//# sourceMappingURL=settings.js.map