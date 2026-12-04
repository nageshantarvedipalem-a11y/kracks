"use client";

export default function ReportsPage() {
  return (
    <div>
      <h1 className="text-2xl font-black">Reports and analytics</h1>
      <p className="mt-1 max-w-xl text-sm leading-6 text-[#6b6458]">The dashboard chart is your sales, order and earnings trend for the dates you choose. This export lists every item in your own orders. It does not include another vendor’s lines.</p>
      <a href="/api/v1/seller/reports/sales.csv" className="mt-4 inline-flex rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Download sales CSV</a>
    </div>
  );
}
