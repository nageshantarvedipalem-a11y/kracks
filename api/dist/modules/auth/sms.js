"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.smsProvider = smsProvider;
exports.otpTtlMs = otpTtlMs;
exports.maskPhone = maskPhone;
function smsProvider() {
    const authKey = process.env.MSG91_AUTH_KEY?.trim();
    const templateId = process.env.MSG91_TEMPLATE_ID?.trim();
    if (!authKey || !templateId)
        return null;
    return {
        name: "msg91",
        async send(nationalPhone, code) {
            const response = await fetch("https://control.msg91.com/api/v5/otp", {
                method: "POST",
                headers: { authkey: authKey, "content-type": "application/json" },
                body: JSON.stringify({
                    template_id: templateId,
                    mobile: `91${nationalPhone}`,
                    otp: code,
                    otp_expiry: Math.round(otpTtlMs() / 60_000),
                }),
            });
            const body = (await response.json().catch(() => null));
            if (!response.ok || body?.type === "error") {
                throw new Error("MSG91 rejected the message.");
            }
        },
    };
}
function otpTtlMs() {
    const requested = Number(process.env.OTP_TTL_SECONDS || 300);
    const seconds = Number.isFinite(requested) ? Math.min(600, Math.max(60, Math.round(requested))) : 300;
    return seconds * 1000;
}
function maskPhone(nationalPhone) {
    return `+91 ${nationalPhone.slice(0, 2)}••• ••${nationalPhone.slice(-3)}`;
}
//# sourceMappingURL=sms.js.map