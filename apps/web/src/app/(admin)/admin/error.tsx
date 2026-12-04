"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const dropped = error.message === "Failed to fetch" || error.message.includes("could not be reached");
  return (
    <div className="mx-auto max-w-lg rounded-3xl bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-black">The admin desk could not finish loading</h1>
      <p className="mt-2 text-sm leading-6 text-[#5c5344]">
        {dropped ? "The page request was interrupted while the desk was compiling. Reload this tab once." : error.message}
      </p>
      <button type="button" onClick={reset} className="mt-4 rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Try again</button>
    </div>
  );
}
