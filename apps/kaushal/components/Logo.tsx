/** A page with a turned corner and one marked rule: the shape of a skill file. */
export const Mark = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden><path d="M5 2h15l7 7v21H5z" fill="var(--ink)" /><path d="M20 2v7h7z" fill="var(--mark)" /><path d="M10 15h4v4h-4zM10 22h4v4h-4z" fill="var(--mark)" /><path d="M16 16h7v2h-7zM16 23h5v2h-5z" fill="var(--bg)" /></svg>
);
