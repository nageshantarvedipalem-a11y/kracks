/** Temporary KRACS brand. Swap this file to reskin every surface. */
module.exports = {
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: "var(--card)",
        primary: "var(--primary)",
        accent: "var(--accent)",
        muted: "var(--muted)",
        border: "var(--border)",
        danger: "var(--danger)",
        gold: "var(--gold)",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-text)"],
      },
      borderRadius: {
        brand: "var(--radius)",
      },
      boxShadow: {
        brand: "var(--shadow)",
      },
    },
  },
};
