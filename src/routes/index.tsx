import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BookOpen, FileText, Library, Plus, Sparkles, WandSparkles } from "lucide-react";
import { hydrateLocalData, readStudio } from "@/lib/local-data";
import { type StudioWork, countStudioWords } from "@/lib/studio-data";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { work?: string } => typeof search["work"] === "string" ? { work: search["work"] } : {},
  head: () => ({ meta: [
    { title: "Letria — Seu espaço de criação" },
    { name: "description", content: "Um espaço para escrever, imaginar e desenvolver histórias com a Lia." },
  ]}),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const [works, setWorks] = useState<StudioWork[]>([]);
  const [idea, setIdea] = useState("");
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    void hydrateLocalData().then(() => {
      if (!active) return;
      setWorks([...readStudio().works].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0,4));
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);
  function begin(event: FormEvent) {
    event.preventDefault();
    try { if (idea.trim()) sessionStorage.setItem("letria.pending-prompt", idea.trim()); } catch {}
    void navigate({to:"/assistente"});
  }
  return <main className="folio-home">
    <section className="folio-welcome">
      <div className="folio-welcome-copy">
        <div className="folio-kicker"><span/> UM LUGAR PARA AS TUAS IDEIAS</div>
        <h1>O que vamos<br/><em>dar vida</em> hoje?</h1>
        <p>Uma história que ainda não encontrou o começo. Um personagem que pede mais profundidade. Um texto que precisa de forma. Começa por onde estiveres.</p>
        <div className="folio-welcome-links"><Link to="/estudio" className="folio-primary-link">Abrir minhas obras <ArrowRight size={17}/></Link><Link to="/atelie" className="folio-text-link">Explorar o Ateliê</Link></div>
      </div>
      <div className="folio-welcome-art" aria-hidden="true">
        <div className="folio-art-orbit orbit-one"/><div className="folio-art-orbit orbit-two"/>
        <div className="folio-art-sheet"><span className="folio-art-number">01 / IDEIA</span><div className="folio-art-rule"/><div className="folio-art-script">Toda história<br/>começa em algum<br/><i>lugar.</i></div><div className="folio-art-signature">LETRIA · CADERNO DE CRIAÇÃO</div></div>
        <span className="folio-art-spark spark-a">✳</span><span className="folio-art-spark spark-b">✧</span>
      </div>
    </section>
    <section className="folio-compose">
      <div className="folio-compose-heading"><span className="folio-compose-icon"><Sparkles size={18}/></span><div><b>Começa com uma ideia</b><small>A Lia ajuda-te a encontrar o próximo passo.</small></div><span className="folio-compose-hint">ESCREVE LIVREMENTE</span></div>
      <form onSubmit={begin} className="folio-compose-form"><textarea value={idea} onChange={e=>setIdea(e.target.value)} rows={2} placeholder="Quero criar uma história sobre… / Preciso de ajuda com…" aria-label="O que queres criar?"/><div className="folio-compose-bottom"><span>Não precisas ter tudo planejado.</span><button type="submit">Conversar com a Lia <ArrowRight size={16}/></button></div></form>
      <div className="folio-prompt-chips"><button onClick={()=>setIdea("Ajuda-me a desenvolver uma ideia de história.")}>Desenvolver uma ideia</button><button onClick={()=>setIdea("Quero criar um personagem marcante. Ajuda-me a construir a ficha dele.")}>Criar personagem</button><button onClick={()=>setIdea("Analisa este trecho e sugere melhorias sem apagar a minha voz: ")}>Rever um trecho</button><button onClick={()=>setIdea("Ajuda-me a planejar os próximos capítulos da minha obra.")}>Planejar capítulos</button></div>
    </section>
    <section className="folio-work-section">
      <div className="folio-section-heading"><div><span className="folio-kicker">O TEU UNIVERSO</span><h2>Obras em andamento</h2><p>As histórias que já começaram a ganhar forma.</p></div><Link to="/estudio" className="folio-view-all">Ver todas <ArrowRight size={16}/></Link></div>
      {loaded && works.length > 0 ? <div className="folio-work-grid">{works.map((work,index)=><Link key={work.id} to="/estudio" search={{work:work.id}} className={"folio-work-card work-tone-" + (index+1)}><div className="folio-work-card-top"><span>MANUSCRITO · {String(index+1).padStart(2,"0")}</span><ArrowRight size={17}/></div><div className="folio-work-card-title">{work.title || "Obra sem título"}</div><div className="folio-work-card-meta"><span>{work.chapters.length} capítulos</span><span>{countStudioWords(work).toLocaleString("pt-BR")} palavras</span></div><div className="folio-work-card-line"/></Link>)}<Link to="/estudio" className="folio-new-work"><span><Plus size={20}/></span><b>Começar outra obra</b><small>Uma nova página em branco.</small></Link></div> : <div className="folio-empty-work"><div className="folio-empty-mark"><BookOpen size={23}/></div><div><b>{loaded ? "O teu próximo livro ainda está por nascer." : "A preparar o teu espaço…"}</b><p>{loaded ? "Cria a primeira obra no Estúdio ou começa a explorar uma ideia com a Lia." : "A carregar as tuas obras guardadas."}</p></div><Link to="/estudio">Criar uma obra <ArrowRight size={15}/></Link></div>}
    </section>
    <section className="folio-tools-section"><div className="folio-section-heading"><div><span className="folio-kicker">FERRAMENTAS DE CRIAÇÃO</span><h2>Cada ideia pede um espaço.</h2></div></div><div className="folio-tool-grid">
      <Link to="/estudio" className="folio-tool-card"><span className="tool-icon tool-plum"><BookOpen size={20}/></span><div><b>Estúdio</b><p>Escreve livros, organiza capítulos e acompanha a continuidade.</p></div><ArrowRight size={17}/></Link>
      <Link to="/write" className="folio-tool-card"><span className="tool-icon tool-gold"><FileText size={20}/></span><div><b>Write</b><p>Um espaço livre para qualquer texto, sem precisar criar uma obra.</p></div><ArrowRight size={17}/></Link>
      <Link to="/biblioteca" className="folio-tool-card"><span className="tool-icon tool-blue"><Library size={20}/></span><div><b>Biblioteca</b><p>Guarda referências, documentos, ideias e materiais de pesquisa.</p></div><ArrowRight size={17}/></Link>
      <Link to="/atelie" className="folio-tool-card"><span className="tool-icon tool-rose"><WandSparkles size={20}/></span><div><b>Ateliê</b><p>Experimenta personagens, cenas e universos sem compromisso.</p></div><ArrowRight size={17}/></Link>
    </div></section>
    <footer className="folio-footer"><span>LETRIA · TODA IDEIA MERECE GANHAR VIDA.</span><span>Feito para imaginar sem limites.</span></footer>
  </main>;
}
