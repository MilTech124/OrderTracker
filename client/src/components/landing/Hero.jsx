import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Hammer, Mail, MapPin, Smartphone } from 'lucide-react';
import { BOARD_ROWS, mailtoHref } from './content.js';
import { DepartureBoard, Magnetic, PhoneFrame, ScreenFrame } from './parts.jsx';

const FACTS = [
  { Icon: Smartphone, text: 'Panel kierowcy w telefonie' },
  { Icon: Hammer, text: 'Aplikacja na telefon w przygotowaniu' },
  { Icon: MapPin, text: 'GPS na żywo' },
];

// Pierwszy ekran = teza: tablica odjazdów i prawdziwy panel z telefonem kierowcy. Szyna jest czarna w obu motywach.
// Warstwy kompozycji mają różną głębię: za kursorem przesuwają się (paralaksa) i pochylają (Tilt).
export default function Hero() {
  const stageRef = useRef(null);

  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = stageRef.current.getBoundingClientRect();
    stageRef.current.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    stageRef.current.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  };
  const onLeave = () => {
    stageRef.current.style.setProperty('--px', '0');
    stageRef.current.style.setProperty('--py', '0');
  };

  return (
    <section className="bg-[#141414] text-white" aria-labelledby="hero-title">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-10 pt-12 sm:px-6 lg:grid-cols-[1fr_1.12fr] lg:gap-10 lg:pb-14 lg:pt-20">
        <div>
          <h1
            id="hero-title"
            className="text-[clamp(2.9rem,7.4vw,5.9rem)] font-extrabold leading-[0.95] tracking-[-0.03em] [font-stretch:76%] [text-wrap:balance]"
          >
            Każda dostawa jak{' '}
            <span className="whitespace-nowrap rounded-md bg-[#FFD500] px-2 text-[#121212]">odjazd</span>{' '}
            na tablicy.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            Układasz trasę jednym kliknięciem, kierowca jedzie z jednym dużym przyciskiem pod kciuk, a Ty widzisz
            postęp, godziny i dowód dostawy. Panel dyspozytora, panel kierowcy i mapa floty w jednym narzędziu.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Magnetic>
              <Link to="/register" className="btn btn-primary min-h-[56px] gap-2 px-6 text-base">
                Załóż konto <ArrowRight size={19} />
              </Link>
            </Magnetic>
            <Magnetic>
              <a
                href={mailtoHref}
                className="btn min-h-[56px] gap-2 border-white/40 bg-transparent px-6 text-base text-white hover:border-white hover:bg-white/10"
              >
                <Mail size={18} /> Napisz do nas
              </a>
            </Magnetic>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold text-white/80">
            {FACTS.map(({ Icon, text }) => (
              <li key={text} className="inline-flex items-center gap-2">
                <Icon size={17} className="text-[#FFD500]" aria-hidden="true" /> {text}
              </li>
            ))}
          </ul>
        </div>

        <div ref={stageRef} onPointerMove={onMove} onPointerLeave={onLeave} className="relative pb-16 sm:pb-24 lg:pb-20" style={{ '--px': 0, '--py': 0 }}>
          <div className="[transition:transform_0.25s_ease-out]" style={{ transform: 'translate3d(calc(var(--px) * 10px), calc(var(--py) * 8px), 0)' }}>
            <ScreenFrame
              base="panel-planer"
              alt="Panel dyspozytora: trasa z ośmioma przystankami poprowadzona po mapie, z godzinami przyjazdu i czasem na miejscu"
              eager
              className="[&_figure]:border-[#FFD500]"
            />
          </div>
          <div
            className="absolute -bottom-2 left-2 w-[34%] max-w-[210px] [transition:transform_0.25s_ease-out] sm:left-6 sm:max-w-[250px] lg:-left-8 lg:w-[36%] lg:max-w-[270px]"
            style={{ transform: 'translate3d(calc(var(--px) * -26px), calc(var(--py) * -20px), 0)' }}
          >
            <PhoneFrame
              base="phone-nastepny"
              alt="Aplikacja kierowcy: karta następnego przystanku z godziną planu i przyciskiem „Dostarczone i nawiguj dalej”"
              eager
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <DepartureBoard rows={BOARD_ROWS} />
      </div>
    </section>
  );
}
