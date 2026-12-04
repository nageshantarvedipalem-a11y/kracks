import { PrismaService } from "../prisma/prisma.service";

export interface CommerceSettings {
  defaultCommissionBps: number;
  gstBps: number;
  returnWindowDays: number;
  pointValuePaise: number;
  pointsPerHundredRupees: number;
  rewardCapBps: number;
  reservationMinutes: number;
  referralPoints: number;
  referralWelcomePoints: number;
  rewardsEnabled: number;
  rewardsExpiryDays: number;
}

const DEFAULTS: CommerceSettings = {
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

export async function loadSettings(prisma: PrismaService): Promise<CommerceSettings> {
  const rows = await prisma.appSetting.findMany();
  const settings = { ...DEFAULTS };
  for (const row of rows) {
    if (row.key in settings) {
      const value = row.value;
      if (typeof value === "number") (settings as Record<string, number>)[row.key] = value;
    }
  }
  return settings;
}

export async function deliveryRuleFor(prisma: PrismaService, pincode?: string) {
  if (pincode) {
    const exact = await prisma.deliveryRule.findUnique({ where: { pincode } });
    if (exact) return exact;
  }
  return prisma.deliveryRule.findUnique({ where: { pincode: "*" } });
}
