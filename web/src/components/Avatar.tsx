import type { Address } from "viem";

/** A little face whose colours and eyes are derived from the address. */
export function Avatar({ address, size = 36 }: { address: Address; size?: number }) {
  const seed = parseInt(address.slice(2, 10), 16);
  const hue = seed % 360;
  const eye = 2 + (seed % 3);
  return (
    <svg viewBox="0 0 36 36" width={size} height={size} aria-hidden="true" className="avatar">
      <rect width="36" height="36" rx="12" fill={`hsl(${hue} 85% 65%)`} />
      <circle cx="13" cy="16" r={eye} fill="#1b1033" />
      <circle cx="24" cy="16" r={eye} fill="#1b1033" />
      <path
        d={(seed >> 3) % 2 ? "M12 24q6 6 12 0" : "M13 25h10"}
        stroke="#1b1033"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
