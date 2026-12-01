import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSupabase } from "@/lib/supabase";
import {
  getStoredContentMode,
  rememberContentModeLocally,
  syncContentModeWithAccount,
  type ContentMode,
} from "@/lib/age";

export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [lockedMode, setLockedMode] = useState<ContentMode | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const localMode = getStoredContentMode();
    if (localMode) setLockedMode(localMode);
    void syncContentModeWithAccount(null).then((accountMode) => {
      if (!active) return;
      const mode = accountMode ?? localMode;
      if (mode) {
        rememberContentModeLocally(mode);
        setLockedMode(mode);
        setOpen(false);
      } else {
        setOpen(true);
      }
    });
    const supabase = getSupabase();
    const subscription = supabase?.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        void syncContentModeWithAccount(getStoredContentMode()).then((accountMode) => {
          if (!active) return;
          if (accountMode) {
            rememberContentModeLocally(accountMode);
            setLockedMode(accountMode);
            setOpen(false);
          }
        });
      }, 0);
    }).data.subscription;
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  async function chooseMode(mode: ContentMode) {
    if (saving || lockedMode) return;
    setSaving(true);
    rememberContentModeLocally(mode);
    setLockedMode(mode);
    setOpen(false);
    await syncContentModeWithAccount(mode);
    setSaving(false);
  }

  return (
    <Dialog open={open}>
      <DialogContent
        className="max-w-md [&>button]:hidden"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Como você vai utilizar o Letria?</DialogTitle>
          <DialogDescription>
            Escolha o ambiente adequado à sua faixa etária. Essa escolha fica vinculada ao aparelho
            e, quando você entra na sua conta, também ao perfil.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">Modo juvenil · Menores de 18 anos</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Escrita e criação com proteções adicionais, sem conteúdo sexual explícito e com
              violência gráfica limitada.
            </p>
            <Button
              className="mt-3 w-full"
              variant="outline"
              disabled={saving || Boolean(lockedMode)}
              onClick={() => void chooseMode("juvenile")}
            >
              Tenho menos de 18 anos
            </Button>
          </div>
          <div className="rounded-xl border border-border p-3">
            <h3 className="font-semibold">Modo adulto · 18 anos ou mais</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Para escritores adultos que trabalham com temas maduros, respeitando as regras de
              segurança da plataforma.
            </p>
            <Button
              className="mt-3 w-full"
              disabled={saving || Boolean(lockedMode)}
              onClick={() => void chooseMode("adult")}
            >
              Tenho 18 anos ou mais
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            A seleção não é uma verificação documental de idade. Não é possível trocar o modo nas
            configurações comuns; correções de cadastro precisam de um processo próprio.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
