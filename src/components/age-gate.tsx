import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { isAgeConfirmedLocally, rememberAgeLocally, syncAgeWithAccount } from "@/lib/age";
import { MIN_AGE } from "@/lib/ai/lia-safety";

// Confirmação de maioridade na primeira visita. O servidor também exige essa confirmação
// (cabeçalho ou conta) e faz a triagem de conteúdo; isto aqui é a parte visível.
// A idade mínima vem de MIN_AGE em lia-safety.ts — mude lá e os textos acompanham.
export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (isAgeConfirmedLocally()) {
      void syncAgeWithAccount(true);
      return;
    }
    setOpen(true);
    // Quem já confirmou na conta em outro aparelho não precisa confirmar de novo.
    void syncAgeWithAccount(false).then((confirmed) => {
      if (confirmed) {
        rememberAgeLocally();
        setOpen(false);
      }
    });
  }, []);

  function confirmAge() {
    rememberAgeLocally();
    void syncAgeWithAccount(true);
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
          <DialogTitle>
            {denied
              ? `Conteúdo para maiores de ${MIN_AGE}`
              : `Você tem ${MIN_AGE} anos ou mais?`}
          </DialogTitle>
          <DialogDescription>
            {denied
              ? `O Letria é só para maiores de ${MIN_AGE} anos. Volte quando completar a idade.`
              : "O Letria é uma plataforma de escrita para adultos e pode gerar histórias com temas e conteúdo adulto."}
          </DialogDescription>
        </DialogHeader>
        {!denied && (
          <div className="grid gap-2">
            <Button onClick={confirmAge}>{`Sim, tenho ${MIN_AGE} anos ou mais`}</Button>
            <Button variant="ghost" onClick={() => setDenied(true)}>
              {`Não, tenho menos de ${MIN_AGE}`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
