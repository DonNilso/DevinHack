export function ShipMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="5 3 55 55"
      fill="currentColor"
      aria-hidden
    >
      <rect x="17" y="24" width="7" height="6" rx="1.2" />
      <rect x="26" y="24" width="7" height="6" rx="1.2" />
      <rect x="35" y="24" width="7" height="6" rx="1.2" />
      <rect x="26" y="16" width="7" height="6" rx="1.2" />
      <rect x="35" y="16" width="7" height="6" rx="1.2" />
      <path d="M7 32C17 36 37 37 58 25C50 41 30 47 15 42C11 40.5 8.5 37 7 32Z" />
    </svg>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <span className="mark">
        <ShipMark size={32} />
      </span>
      Tradepassport
    </div>
  );
}
