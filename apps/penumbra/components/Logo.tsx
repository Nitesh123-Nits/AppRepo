export default function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <circle cx="16" cy="16" r="13" stroke="rgb(var(--gold))" strokeWidth="1.6" />
      <circle cx="18.6" cy="16" r="10.2" stroke="rgb(var(--gold))" strokeOpacity=".7" strokeWidth="1.1" />
      <circle cx="21" cy="16" r="7.6" fill="rgb(var(--gold))" />
    </svg>
  );
}
