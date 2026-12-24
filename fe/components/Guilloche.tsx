// /app's background: the engraved rosette of a banknote or a cheque, very large and faint. It takes the colour of the
// answer ([data-check] on the address field, see globals.css) and its rings turn slowly against each other.

/** One wavy ring as a path; the ring is this path repeated `copies` times, each turned a little. */
const wave = (radius: number, depth: number, petals: number) => {
  const n = petals * 14;
  const at = (i: number) => {
    const a = (i / n) * Math.PI * 2;
    const r = radius + depth * Math.cos(petals * a);
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  };
  return `M${Array.from({ length: n }, (_, i) => at(i)).join("L")}Z`;
};

const RINGS = [
  { id: "a", d: wave(415, 75, 24), petals: 24, copies: 8 },
  { id: "b", d: wave(262, 92, 14), petals: 14, copies: 9 },
  { id: "c", d: wave(112, 72, 9), petals: 9, copies: 8 },
];

export const Guilloche = () => (
  <div className="guilloche" aria-hidden="true">
    {RINGS.map(({ id, d, petals, copies }) => (
      <svg key={id} viewBox="-500 -500 1000 1000" fill="none" stroke="currentColor">
        <path id={`ring-${id}`} d={d} />
        {Array.from({ length: copies - 1 }, (_, i) => (
          <use key={i} href={`#ring-${id}`} transform={`rotate(${(((i + 1) * 360) / petals / copies).toFixed(3)})`} />
        ))}
      </svg>
    ))}
  </div>
);
