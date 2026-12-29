import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Menu,
  Moon,
  PenLine,
  Sparkles,
  Sun,
  X,
  MessageCircleHeart,
  Gem,
  Library,
  Search,
  Palette,
  FilePenLine,
  House,
} from "lucide-react";
import liaAvatar from "@/assets/lia-avatar.jpg";
import { Button } from "@/components/ui/button";
import { AccountButton } from "@/components/account-button";

export function Logo({ wordmarkClassName = "" }: { wordmarkClassName?: string }) {
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-2.5" aria-label="Letria, início">
      <img
        src="/letria-logo.png"
        alt=""
        width={52}
        height={52}
        className="h-12 w-12 shrink-0 object-contain transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-[1.03]"
      />
      <span className={`font-serif text-[1.55rem] font-semibold tracking-tight ${wordmarkClassName}`}>
        Letria<span className="text-primary">.</span>
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const d = localStorage.getItem("letria-theme") === "dark";
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
  }, []);
  return (
    <Button variant="ghost" size="icon"
      aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
      title={dark ? "Tema claro" : "Tema escuro"}
      onClick={() => {
        const d = !dark;
        setDark(d);
        document.documentElement.classList.toggle("dark", d);
        localStorage.setItem("letria-theme", d ? "dark" : "light");
      }}
      className="icon-button"
    >
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </Button>
  );
}

const navigation = [
  { to: "/inicio" as const, label: "Início", icon: House },
  { to: "/assistente" as const, label: "Lia", icon: Sparkles },
  { to: "/estudio" as const, label: "Estúdio", icon: PenLine },
  { to: "/ferramentas" as const, label: "Ferramentas", icon: BookOpen },
  { to: "/biblioteca" as const, label: "Biblioteca", icon: Library },
  { to: "/atelie" as const, label: "Ateliê", icon: Palette },
  { to: "/write" as const, label: "Write", icon: FilePenLine },
  { to: "/busca" as const, label: "Busca", icon: Search },
  { to: "/planos" as const, label: "Planos", icon: Gem },
];

export function SiteHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <header className="site-header sticky top-0 z-40">
      <div className="mx-auto grid h-[4.5rem] max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 sm:px-6 xl:flex xl:justify-between xl:gap-3">
        <Logo />
        <nav className="hidden min-w-0 items-center gap-0.5 xl:flex" aria-label="Navegação principal">
          {navigation.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`nav-link ${active ? "nav-link-active" : ""}`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.8} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <Button asChild variant="ghost" size="icon" className="xl:hidden"><Link to="/busca" aria-label="Busca universal" title="Busca universal"><Search /></Link></Button>
          <ThemeToggle />
          <AccountButton />
          <Button variant="ghost" size="icon"
            type="button"
            className="icon-button xl:hidden"
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-border/70 bg-background px-4 py-3 shadow-lg xl:hidden">
          <nav className="mx-auto grid max-w-7xl gap-1" aria-label="Navegação móvel">
            {navigation.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`mobile-nav-link ${pathname === to ? "mobile-nav-link-active" : ""}`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{label}</span>
                <ChevronDown className="ml-auto h-4 w-4 -rotate-90 opacity-40" />
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

export function LiaAvatar({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <img
      src={liaAvatar}
      alt="Lia"
      className={`${className} shrink-0 rounded-full object-cover object-top ring-2 ring-background shadow-sm`}
    />
  );
}

export function LiaHelp() {
  return (
    <Link
      to="/assistente"
      aria-label="Conversar com a Lia"
      className="lia-floating-help"
    >
      <span className="relative">
        <LiaAvatar className="h-10 w-10" />
        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
      </span>
      <span className="hidden text-left sm:block">
        <span className="block text-sm font-semibold leading-tight">Fale com a Lia</span>
        <span className="block text-[11px] text-muted-foreground">Estou por aqui para ajudar</span>
      </span>
      <MessageCircleHeart className="h-4 w-4 text-primary sm:ml-1" />
    </Link>
  );
}
