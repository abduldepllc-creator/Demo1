/** Decorative streaks taken from the logo. Pure CSS. */
const lines = [
  ["12%", "14rem", "0s", "6s"],
  ["28%", "7rem", "-2.4s", "4.2s"],
  ["43%", "18rem", "-4s", "7.5s"],
  ["61%", "9rem", "-1.2s", "5s"],
  ["74%", "12rem", "-3.1s", "6.4s"],
  ["90%", "6rem", "-0.6s", "4.6s"],
];

export function SpeedLines() {
  return (
    <div aria-hidden className="speed-lines">
      {lines.map(([top, width, animationDelay, animationDuration]) => (
        <i key={top} style={{ top, width, animationDelay, animationDuration }} />
      ))}
    </div>
  );
}
