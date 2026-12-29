import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BookOpen, Menu, Moon, PenLine, Sparkles, Sun, X,
  Library, Search, Palette, FilePenLine, House, Wrench, Gem,
  PanelLeftClose, PanelLeftOpen, ArrowLeft,
} from "lucide-react";
import liaAvatar from "@/assets/lia-avatar.jpg";
import { Button } from "@/components/ui/button";
import { AccountButton } from "@/components/account-button";

export function Logo({ wordmarkClassName = "" }: { wordmarkClassName?: string }) {
  return (
    <Link to="/" className="group flex min-w-0 shrink-0 items-center gap-2.5" aria-label="Letria, início">
      <img src="/letria-logo.png" alt="" width={44} height={44}
        className="h-10 w-10 shrink-0 object-contain transition-transform duration-300 group-hover:-rotate-2 group-hover:scale-[1.03]" />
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
      }} className="icon-button">
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </Button>
  );
}

const navigation = [
  { to: "/inicio" as const, label: "Início", icon: House, group: "workspace" },
  { to: "/estudio" as const, label: "Estúdio", icon: BookOpen, group: "workspace" },
  { to: "/assistente" as const, label: "Lia", icon: Sparkles, group: "create" },
  { to: "/biblioteca" as const, label: "Biblioteca", icon: Library, group: "organize" },
  { to: "/ferramentas" as const, label: "Ferramentas", icon: Wrench, group: "organize" },
  { to: "/busca" as const, label: "Busca", icon: Search, group: "other" },
  { to: "/planos" as const, label: "Planos", icon: Gem, group: "other" },
];

const groups = [
  { id: "workspace", label: "ESPAÇO DE TRABALHO" },
  { id: "create", label: "ESCRITA" },
  { id: "organize", label: "ORGANIZAÇÃO" },
  { id: "other", label: "LETRIA" },
];

export function SiteHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const routeSearch = useRouterState({ select: (state) => state.location.search as Record<string, unknown> });
  const studioSection = typeof routeSearch["section"] === "string" ? routeSearch["section"] : "manuscript";
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        void navigate({ to: "/busca" });
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [navigate]);

  const links = (mobile = false) => pathname.startsWith("/estudio") ? (
    <div className={`studio-nav ${mobile ? "studio-nav-mobile" : ""}`}>
      <div className="studio-nav-main">
        <p className="nav-group-label">SUA OBRA</p>
        {[
          { section: "manuscript", label: "Manuscrito", icon: BookOpen, description: "Capítulos e estrutura" },
          { section: "write", label: "Write", icon: FilePenLine, description: "Escrita livre" },
          { section: "atelier", label: "Ateliê", icon: Palette, description: "Exploração criativa" },
          { section: "tools", label: "Ferramentas", icon: Wrench, description: "Revisão e recursos" },
        ].map(({ section, label, icon: Icon, description }) => (
          <Link key={section} to="/estudio" search={section === "manuscript" ? {} : { section }}
            title={collapsed && !mobile ? label : undefined}
            className={`nav-link studio-mode-link ${studioSection === section ? "nav-link-active" : ""} ${collapsed && !mobile ? "nav-link-collapsed" : ""}`}>
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8}/>
            <span className={`min-w-0 flex-1 ${collapsed && !mobile ? "xl:hidden" : ""}`}>
              <span className="block">{label}</span>
              {!collapsed && <span className="studio-mode-description">{description}</span>}
            </span>
            {studioSection === section && <span className="nav-active-indicator"/>}
          </Link>
        ))}
      </div>
      <div className="studio-nav-escape">
        <Link to="/inicio" className="studio-exit-link"><ArrowLeft className="h-4 w-4 shrink-0"/><span>Sair do Estúdio</span></Link>
        <Link to="/assistente" className="studio-lia-link"><Sparkles className="h-[18px] w-[18px] shrink-0"/><span>Conversar com a Lia</span></Link>
      </div>
    </div>
  ) : groups.map((group) => (
    <div key={group.id} className="nav-group">
      <p className="nav-group-label">{group.label}</p>
      {navigation.filter((item) => item.group === group.id).map(({ to, label, icon: Icon }) => {
        const active = pathname === to || (to === "/estudio" && pathname.startsWith("/estudio"));
        return (
          <Link key={to} to={to} title={collapsed && !mobile ? label : undefined}
            className={`nav-link ${active ? "nav-link-active" : ""} ${collapsed && !mobile ? "nav-link-collapsed" : ""}`}>
            <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
            <span className={collapsed && !mobile ? "xl:hidden" : ""}>{label}</span>
            {active && <span className="nav-active-indicator" />}
          </Link>
        );
      })}
    </div>
  ));

  return (
    <>
      <aside className={`app-sidebar ${collapsed ? "app-sidebar-collapsed" : ""}`}>
        <div className="sidebar-brand">
          <Logo wordmarkClassName={collapsed ? "xl:hidden" : ""} />
          <button type="button" className="sidebar-collapse" aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            title={collapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setCollapsed((v) => !v)}>
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <nav className="sidebar-navigation" aria-label="Navegação principal">{links()}</nav>
        <div className="sidebar-bottom">
          <div className="sidebar-quick-actions">
            <Link to="/busca" className="sidebar-utility"><Search className="h-4 w-4"/><span className={collapsed ? "xl:hidden" : ""}>Buscar no Letria</span><kbd className={collapsed ? "hidden" : ""}>Ctrl/⌘ K</kbd></Link>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <AccountButton />
            </div>
          </div>
          <div className="sidebar-note">
            <img src={liaAvatar} alt="" className="h-9 w-9 rounded-full object-cover object-top"/>
            <div className={`min-w-0 ${collapsed ? "xl:hidden" : ""}`}>
              <p className="text-sm font-semibold">Sua jornada de escrita</p>
              <p className="text-xs text-muted-foreground">Toda ideia merece ganhar vida.</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="mobile-header">
        <Logo />
        <div className="flex items-center gap-1">
          <Link to="/busca" aria-label="Buscar" className="icon-button inline-grid place-items-center"><Search className="h-[18px] w-[18px]"/></Link>
          <ThemeToggle />
          <Button variant="ghost" size="icon" className="icon-button" aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen} onClick={() => setMobileOpen((v) => !v)}>
            {mobileOpen ? <X className="h-5 w-5"/> : <Menu className="h-5 w-5"/>}
          </Button>
        </div>
      </header>
      {mobileOpen && (
        <div className="mobile-nav-backdrop" onClick={() => setMobileOpen(false)}>
          <nav className="mobile-nav-panel" aria-label="Navegação móvel" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <Logo/><button className="icon-button" onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><X className="h-5 w-5"/></button>
            </div>
            {links(true)}
            <div className="mt-auto border-t border-border pt-3"><AccountButton /></div>
          </nav>
        </div>
      )}
    </>
  );
}

export function LiaAvatar({ className = "h-9 w-9" }: { className?: string }) {
  return <img src={liaAvatar} alt="Lia" className={`${className} shrink-0 rounded-full object-cover object-top ring-2 ring-background shadow-sm`} />;
}

export function LiaHelp() {
  return (
    <Link to="/assistente" aria-label="Conversar com a Lia" className="lia-floating-help">
      <span className="relative"><LiaAvatar className="h-10 w-10"/><span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500"/></span>
      <span className="hidden text-left sm:block"><span className="block text-sm font-semibold leading-tight">Fale com a Lia</span><span className="block text-[11px] text-muted-foreground">Sua parceira de escrita</span></span>
      <Sparkles className="h-4 w-4 text-primary sm:ml-1"/>
    </Link>
  );
}
