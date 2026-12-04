export default function AdminReports() {
  return (
    <div>
      <h1 className="text-2xl font-black">Reports</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-[#6b6458]">The sales file uses recorded seller orders and leaves out unpaid, cancelled, and rejected parts. Revenue on the overview is the same order data for the dates you pick.</p>
      <a href="/api/v1/admin/reports/sales.csv" className="mt-5 inline-flex h-11 items-center rounded-full bg-[#1a1a1a] px-4 text-sm font-bold text-white">Download sales CSV</a>
    </div>
  );
}
