"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

interface RewardAdmin { settings: Record<string, number>; holders: number; outstandingPoints: number }

export default function AdminRewards() {
  const [data, setData] = useState<RewardAdmin | null>(null);
  const [enabled, setEnabled] = useState("0");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    api<RewardAdmin>("/admin/rewards").then((row) => {
      setData(row);
      setEnabled(String(row.settings.rewardsEnabled ?? 0));
    }).catch((caught) => setError(caught instanceof Error ? caught.message : "Rewards could not be loaded."));
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const next = await api<RewardAdmin>("/admin/rewards/settings", { method: "POST", body: JSON.stringify({ rewardsEnabled: Number(enabled) }) });
      setData(next);
      setNotice("Reward setting saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rewards could not be updated.");
    }
  }
  return (
    <div>
      <h1 className="text-2xl font-black">Rewards</h1>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      {data ? <p className="mt-3 text-sm text-[#5c5344]">{data.holders} reward accounts · {data.outstandingPoints} points outstanding. Unpublished amounts stay off the shop until a rule is saved.</p> : null}
      <form onSubmit={save} className="mt-4 max-w-sm rounded-3xl bg-white p-4 shadow-sm">
        <label className="text-sm font-semibold">Programme
          <select value={enabled} onChange={(event) => setEnabled(event.target.value)} className="mt-1 h-11 w-full rounded-xl border px-3"><option value="0">Off</option><option value="1">On</option></select>
        </label>
        <button className="mt-3 rounded-full bg-[#1a1a1a] px-4 py-2 text-sm font-bold text-white">Save</button>
      </form>
    </div>
  );
}
