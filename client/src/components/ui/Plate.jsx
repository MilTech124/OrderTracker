/** Tablica rejestracyjna (UE, PL) — fizyczny przedmiot, więc zawsze biała, w obu motywach. */
export default function Plate({ value, className = '' }) {
  return (
    <span
      className={`inline-flex items-stretch overflow-hidden rounded-[5px] border-2 border-[#121212] bg-white align-middle ${className}`}
      title="Numer rejestracyjny"
    >
      <span className="grid place-items-center bg-[#0b3d91] px-1 text-[9px] font-bold leading-none text-white">
        PL
      </span>
      <span className="px-2 py-[3px] font-mono text-[13px] font-extrabold uppercase leading-none tracking-[0.1em] text-[#121212]">
        {value}
      </span>
    </span>
  );
}
