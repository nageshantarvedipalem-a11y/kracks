import { STATIC_SHELL_PARAM } from "@/lib/static-shell";
import { ReferralRedirect } from "./referral-redirect";

// The static build emits one shell (/ref/_/); the web server serves it for every referral link.
export function generateStaticParams() {
  return [{ code: STATIC_SHELL_PARAM }];
}

export default function ReferralLanding() {
  return <ReferralRedirect />;
}
