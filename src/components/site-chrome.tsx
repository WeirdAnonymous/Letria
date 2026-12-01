import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Moon, Sun, MessageCircleHeart } from "lucide-react";
import liaAvatar from "@/assets/lia-avatar.jpg";
import { AccountButton } from "@/components/account-button";

export function Logo({ wordmarkClassName = "" }: { wordmarkClassName?: string }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span className={`font-serif text-xl font-semibold tracking-tight ${wordmarkClassName}`}>
        Letria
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
    <button
      aria-label="Alternar modo claro e escuro"
      onClick={() => {
        const d = !dark;
        setDark(d);
        document.documentElement.classList.toggle("dark", d);
        localStorage.setItem("letria-theme", d ? "dark" : "light");
      }}
      className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function SiteHeader() {
  const link =
    "rounded-full px-2 py-1.5 text-[13px] font-medium sm:px-3 sm:text-sm text-muted-foreground transition-colors hover:text-foreground";
  const active = { className: "bg-secondary text-secondary-foreground" };
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Logo wordmarkClassName="hidden min-[400px]:inline" />
        <nav className="flex items-center gap-1">
          <Link to="/assistente" className={link} activeProps={active}>
            Assistente
          </Link>
          <Link to="/ferramentas" className={link} activeProps={active}>
            Ferramentas
          </Link>
          <Link to="/estudio" className={link} activeProps={active}>
            Estúdio
          </Link>
          <AccountButton />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export function LiaAvatar({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <img
      src={liaAvatar}
      alt="Lia"
      className={`${className} shrink-0 rounded-full object-cover object-top ring-2 ring-secondary`}
    />
  );
}

export function LiaHelp() {
  return (
    <Link
      to="/assistente"
      aria-label="Falar com a Lia"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-card py-1.5 pl-1.5 pr-4 text-sm font-medium shadow-elegant ring-1 ring-border transition-transform hover:-translate-y-0.5"
    >
      <LiaAvatar />
      <span className="flex items-center gap-1">
        <MessageCircleHeart className="h-4 w-4 text-primary" /> Ajuda
      </span>
    </Link>
  );
}
