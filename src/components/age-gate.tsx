import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const AGE_KEY = "letria.age-confirmed.v1";

// Confirmação de maioridade na primeira visita. É uma declaração do usuário,
// guardada só neste navegador.
export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(AGE_KEY) !== "yes") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  function confirmAge() {
    try {
      window.localStorage.setItem(AGE_KEY, "yes");
    } catch {
      // sem armazenamento: a pergunta volta na próxima visita
    }
    setOpen(false);
  }

  return (
    <Dialog open={open}>
      <DialogContent
        className="max-w-sm [&>button]:hidden"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{denied ? "Conteúdo para maiores de 18" : "Você tem 18 anos ou mais?"}</DialogTitle>
          <DialogDescription>
            {denied
              ? "O Letria é só para maiores de 18 anos. Volte quando completar a idade."
              : "O Letria é uma plataforma de escrita para adultos e pode gerar histórias com temas e conteúdo adulto."}
          </DialogDescription>
        </DialogHeader>
        {!denied && (
          <div className="grid gap-2">
            <Button onClick={confirmAge}>Sim, tenho 18 anos ou mais</Button>
            <Button variant="ghost" onClick={() => setDenied(true)}>
              Não, tenho menos de 18
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
