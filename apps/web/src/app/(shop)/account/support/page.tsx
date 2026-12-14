"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

interface Ticket { id: string; subject: string; status: string; messages: Array<{ id: string; body: string; senderId: string }> }

export default function SupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  function load() { api<Ticket[]>("/support/tickets").then(setTickets).catch(() => setTickets([])); }
  useEffect(load, []);

  async function open(event: FormEvent) {
    event.preventDefault();
    await api("/support/tickets", { method: "POST", body: JSON.stringify({ subject, body }) });
    setSubject("");
    setBody("");
    load();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={open} className="space-y-3">
        <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">Support</h1>
        <input required value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" className="w-full rounded-2xl border border-border bg-card px-3 py-2" />
        <textarea required value={body} onChange={(event) => setBody(event.target.value)} placeholder="How can we help?" className="h-32 w-full rounded-2xl border border-border bg-card px-3 py-2" />
        <Button type="submit">Open ticket</Button>
      </form>
      <div className="space-y-4">
        {tickets.length === 0 ? <p>No conversations yet.</p> : null}
        {tickets.map((ticket) => (
          <article key={ticket.id} className="rounded-2xl border border-border bg-card p-4">
            <h2 className="text-xl font-bold text-[#0b1a45]">{ticket.subject}</h2>
            <p className="text-xs uppercase tracking-[0.14em]">{ticket.status}</p>
            {ticket.messages.map((message) => <p key={message.id} className="mt-2 text-sm">{message.body}</p>)}
          </article>
        ))}
      </div>
    </div>
  );
}
