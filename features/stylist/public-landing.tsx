"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  Heart,
  Shirt,
  Sparkles,
} from "lucide-react";
import StylistLogo from "@/features/stylist/stylist-logo";

type PublicLandingProps = {
  onOpenAuth: (mode: "login" | "register") => void;
  onOpenLegal: (page: "terms" | "privacy" | "cookies") => void;
};

const features = [
  {
    number: "01",
    title: "Closet inteligente",
    description: "Organize suas roupas por categoria, paleta de cores, estilo e clima.",
    icon: Shirt,
  },
  {
    number: "02",
    title: "Montador de looks",
    description: "Combine peças do seu acervo e salve suas combinações favoritas.",
    icon: Sparkles,
  },
  {
    number: "03",
    title: "Comunidade & acervo",
    description: "Inspire-se com looks reais e adicione peças ao seu closet com um clique.",
    icon: Heart,
  },
];

export default function PublicLanding({ onOpenAuth, onOpenLegal }: PublicLandingProps) {
  return (
    <div className="public-landing min-h-screen overflow-hidden bg-[#0A0A0A] text-[#F1F0F4]">
      <header className="relative mx-auto flex h-[82px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:h-[96px]">
        <Link href="/" aria-label="Stylist, página inicial" className="flex h-12 w-auto items-center md:h-14">
          <StylistLogo className="h-12 w-auto border-0 bg-transparent object-contain shadow-none mix-blend-screen md:h-14" priority />
        </Link>
        <nav aria-label="Acesso à conta" className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth("login")}
            className="rounded-full border border-white/15 px-4 py-2.5 text-xs font-semibold text-white/80 transition hover:border-white/35 hover:text-white sm:px-5 sm:text-sm"
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth("register")}
            className="rounded-full bg-[#D4FF33] px-4 py-2.5 text-xs font-bold text-[#10110A] transition hover:bg-[#E1FF69] sm:px-5 sm:text-sm"
          >
            Criar conta
          </button>
        </nav>
      </header>

      <main>
        <section aria-labelledby="public-hero-title" className="relative isolate mx-auto flex max-w-4xl flex-col items-center px-5 pb-20 pt-12 text-center sm:px-8 sm:pt-16 lg:min-h-[540px] lg:justify-center lg:pb-24 lg:pt-10">
          <div aria-hidden="true" className="public-hero-glow pointer-events-none absolute left-1/2 top-[43%] z-0 h-[430px] w-[min(100%,900px)] -translate-x-1/2 -translate-y-1/2" />
          <div className="relative z-[1] flex w-full flex-col items-center">
            <p className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#D4FF33]/20 bg-[#D4FF33]/[0.06] px-3.5 py-2 text-[9px] font-bold tracking-[0.17em] text-[#D4FF33] sm:text-[10px]">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-[#D4FF33] shadow-[0_0_10px_#D4FF33]" />
              SEU GUARDA-ROUPA DIGITAL INTELIGENTE
            </p>
            <h1 id="public-hero-title" className="max-w-4xl text-[clamp(3.35rem,9vw,7.15rem)] font-semibold leading-[0.94] tracking-[-0.075em] text-white">
              Vista o que
              <br className="sm:hidden" /> faz <span className="public-title-accent text-[#D4FF33]">sentido.</span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-sm leading-7 text-[#A7A6B0] sm:text-base sm:leading-8">
              Catalogue suas peças com filtros inteligentes, monte combinações sem bagunçar o quarto e copie looks reais da comunidade direto para o seu armário.
            </p>
            <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 min-[520px]:flex-row">
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#D4FF33] px-6 text-sm font-bold text-[#10110A] shadow-[0_8px_32px_#D4FF3320] transition hover:-translate-y-0.5 hover:bg-[#E1FF69]"
              >
                Começar agora — criar conta <ArrowRight size={17} />
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full border border-white/15 px-6 text-sm font-semibold text-white/85 transition hover:border-white/35 hover:bg-white/[0.04]"
              >
                Já tenho conta
              </button>
            </div>
            <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[10px] font-medium text-[#92919C] sm:text-[11px]">
              <li className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#D4FF33]" />100% gratuito</li>
              <li className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#D4FF33]" />Acesso em qualquer dispositivo</li>
              <li className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#D4FF33]" />Closet e comunidade integrados</li>
            </ul>
          </div>
        </section>

        <section aria-label="O que você encontra no Stylist" className="relative mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-20">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/[0.09]" />
            <p className="text-[9px] font-semibold tracking-[0.19em] text-[#777681]">ESTILO COM MAIS INTENÇÃO</p>
            <span className="h-px flex-1 bg-white/[0.09]" />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {features.map(({ number, title, description, icon: Icon }) => (
              <article key={number} className="group rounded-2xl border border-white/[0.09] bg-white/[0.025] p-5 transition hover:border-[#D4FF33]/25 hover:bg-white/[0.04] sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold tracking-[0.13em] text-[#D4FF33]">{number} / 03</span>
                  <Icon size={17} strokeWidth={1.7} className="text-[#8E8B98] transition group-hover:text-[#D4FF33]" />
                </div>
                <h3 className="mt-5 text-base font-semibold tracking-tight text-white">{title}</h3>
                <p className="mt-2 max-w-sm text-xs leading-6 text-[#96949F]">{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] px-5 py-6 text-[10px] text-[#92919C] sm:px-8">
        <span>stylist © 2026 · Feito para vestir a vida real.</span>
        <nav aria-label="Informações legais" className="flex flex-wrap gap-x-4 gap-y-2">
          <button type="button" onClick={() => onOpenLegal("terms")} className="transition hover:text-white">Termos de Uso</button>
          <button type="button" onClick={() => onOpenLegal("privacy")} className="transition hover:text-white">Política de Privacidade</button>
          <button type="button" onClick={() => onOpenLegal("cookies")} className="transition hover:text-white">Preferências de Cookies</button>
        </nav>
      </footer>
    </div>
  );
}
