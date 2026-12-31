import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Command, Feather, FolderOpen, Library, Menu, Moon, PenLine, Search, Settings2, Sparkles, Sun, X } from "lucide-react";
import { AccountButton } from "@/components/account-button";
import liaAvatar from "@/assets/lia-avatar.jpg";

const items = [
  { to: "/inicio" as const, label: "Visão geral", icon: BookOpen },
  { to: "/assistente" as const, label: "Conversar com Lia", icon: Sparkles },
  { to: "/estudio" as const, label: "Obras", icon: Feather },
  { to: "/write" as const, label: "Escrita livre", icon: PenLine },
  { to: "/biblioteca" as const, label: "Biblioteca", icon: Library },
  { to: "/atelie" as const, label: "Ateliê", icon: FolderOpen },
];

function ThemeControl() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const value = localStorage.getItem("letria-theme") === "dark";
    setDark(value);
    document.documentElement.classList.toggle("dark", value);
  }, []);
  return <button className="folio-icon-button" type="button" aria-label={dark ? "Usar tema claro" : "Usar tema escuro"} onClick={() => {
    const value = !dark; setDark(value); document.documentElement.classList.toggle("dark", value);
    localStorage.setItem("letria-theme", value ? "dark" : "light");
  }}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>;
}

export function SiteHeader() {
  const pathname = useRouterState({ select: state => state.location.pathname });
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [pathname]);
  return <>
    <header className="folio-topbar">
      <Link to="/" className="folio-brand" aria-label="Letria, início">
        <span className="folio-mark"><span>L</span><i/></span>
        <span className="folio-word">letria<span>.</span><small>ESPAÇO DE CRIAÇÃO</small></span>
      </Link>
      <div className="folio-top-center"><span className="folio-status-dot"/><span>Seu espaço está pronto para criar</span></div>
      <div className="folio-top-actions">
        <Link to="/busca" className="folio-icon-button" aria-label="Buscar"><Search size={17}/></Link>
        <ThemeControl/>
        <AccountButton/>
        <button className="folio-icon-button folio-mobile-menu" type="button" onClick={() => setMenu(v => !v)} aria-label={menu ? "Fechar menu" : "Abrir menu"}>{menu ? <X size={19}/> : <Menu size={19}/>}</button>
      </div>
    </header>
    <aside className="folio-rail">
      <div className="folio-rail-label">ESPAÇO</div>
      <nav aria-label="Navegação principal">
        {items.map(({to,label,icon:Icon}) => <Link key={to} to={to} className={pathname === to || (to === "/estudio" && pathname.startsWith("/estudio")) ? "folio-nav-link is-active" : "folio-nav-link"} title={label}>
          <Icon size={19} strokeWidth={1.7}/><span>{label}</span>
        </Link>)}
      </nav>
      <div className="folio-rail-bottom">
        <Link to="/ferramentas" className="folio-nav-link" title="Ferramentas"><Settings2 size={19}/><span>Ferramentas</span></Link>
        <div className="folio-lia-chip"><LiaAvatar className="h-9 w-9"/><span><b>Lia</b><small>Ao teu lado na escrita</small></span><span className="folio-online"/></div>
      </div>
    </aside>
    {menu && <div className="folio-mobile-drawer"><div className="folio-mobile-panel">{items.map(({to,label,icon:Icon})=><Link key={to} to={to} className="folio-mobile-link"><Icon size={19}/>{label}<ArrowUpRight size={15}/></Link>)}<Link to="/ferramentas" className="folio-mobile-link"><Settings2 size={19}/>Ferramentas</Link></div></div>}
  </>;
}

function LiaAvatar({ className = "h-9 w-9" }: { className?: string }) { return <img src={liaAvatar} alt="Lia" className={`${className} shrink-0 rounded-full object-cover object-top ring-2 ring-white/70`} />; }\n\nexport function LiaHelp() {
  return <Link to="/assistente" className="folio-lia-float"><LiaAvatar className="h-10 w-10"/><span><b>Uma ideia na cabeça?</b><small>Converse com a Lia</small></span><ArrowUpRight size={17}/></Link>;
}
