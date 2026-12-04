"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Role { id: string; name: string; _count: { users: number }; permissions: { permission: { key: string } }[] }
interface Rule { id: string; pincode: string; serviceable: boolean; chargePaise: number; codAllowed: boolean }

export default function AdminSettings() {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api<Role[]>("/admin/roles"), api<Rule[]>("/admin/delivery-rules")])
      .then(([roleRows, ruleRows]) => { setRoles(roleRows); setRules(ruleRows); })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Settings could not be loaded."));
  }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Settings</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#6b6458]">Platform access uses the existing roles. Super admin can do every admin action. Admin staff can use the desk except payouts. Separate job titles such as finance manager are not additional accounts.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {(roles || []).map((role) => (
          <article key={role.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-black">{role.name}</h2>
            <p className="text-sm text-[#6b6458]">{role._count.users} people · {role.permissions.map((item) => item.permission.key).join(", ") || "No admin permissions"}</p>
          </article>
        ))}
      </div>
      <h2 className="mt-6 font-black">Delivery rules</h2>
      <div className="mt-2 space-y-2">{(rules || []).map((rule) => <p key={rule.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">{rule.pincode === "*" ? "Default" : rule.pincode} · {rule.serviceable ? "serviceable" : "not serviceable"} · charge {rule.chargePaise} paise · cash on delivery {rule.codAllowed ? "yes" : "no"}</p>)}</div>
      <Link href="/admin/audit" className="mt-4 inline-block text-sm font-bold text-[#8a5a00]">Open the audit log</Link>
    </div>
  );
}
