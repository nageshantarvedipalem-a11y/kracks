"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PhoneAuth } from "@/components/auth/phone-auth";
import { markSignedIn, resumeIntent, safeNext } from "@/lib/shopping";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "";
  const staffDesk = next.startsWith("/seller") || next.startsWith("/admin");

  return (
    <PhoneAuth
      startAsStaff={staffDesk}
      onSuccess={async () => {
        markSignedIn();
        const nextPath = safeNext(params.get("next"));
        const resumed = await resumeIntent();
        const desk = nextPath?.startsWith("/admin") || nextPath?.startsWith("/seller") ? nextPath : null;
        router.push(desk || resumed || nextPath || "/account");
        router.refresh();
      }}
    />
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
