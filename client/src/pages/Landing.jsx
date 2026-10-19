import LandingNav from '../components/landing/LandingNav.jsx';
import Hero from '../components/landing/Hero.jsx';
import RouteStage from '../components/landing/RouteStage.jsx';
import {
  DriverApp, Fleet, Orders, Planning, Proof, Routes,
} from '../components/landing/Sections.jsx';
import {
  CtaBand, Faq, Footer, Pricing,
} from '../components/landing/Closing.jsx';

// Strona główna dla niezalogowanych (Persuade): czarna szyna i żółć sygnałowa, prawdziwe zrzuty panelu i aplikacji.
export default function Landing() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <LandingNav />
      <main id="tresc">
        <Hero />
        <RouteStage />
        <Planning />
        <Orders />
        <Routes />
        <DriverApp />
        <Proof />
        <Fleet />
        <Pricing />
        <Faq />
        <CtaBand />
      </main>
      <Footer />
    </div>
  );
}
