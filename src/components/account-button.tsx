import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Cloud, CloudOff, LogOut, RefreshCw, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  SERVER_CLOUD_STATUS,
  getCloudStatus,
  initCloudSync,
  signInWithPassword,
  signOutFromAccount,
  signUpWithPassword,
  subscribeCloudStatus,
  syncNow,
} from "@/lib/cloud-sync";

function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError("Preencha o e-mail e a senha.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const message = await signInWithPassword(cleanEmail, password);
        if (message) setError(message);
      } else {
        const result = await signUpWithPassword(cleanEmail, password);
        if (result.error) setError(result.error);
        else if (result.needsConfirmation) {
          setInfo("Enviamos um e-mail de confirmação. Confirme e depois volte para entrar.");
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{mode === "signin" ? "Entrar" : "Criar conta"}</DialogTitle>
        <DialogDescription>
          Suas histórias ficam salvas na conta e acompanham você em outros aparelhos.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-2">
        <Label htmlFor="letria-email">E-mail</Label>
        <Input
          id="letria-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="letria-password">Senha</Label>
        <Input
          id="letria-password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {mode === "signup" && (
          <p className="text-xs text-muted-foreground">
            Use pelo menos 6 caracteres e guarde bem a senha: por enquanto não há recuperação por e-mail.
          </p>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {info && <p className="text-sm text-muted-foreground">{info}</p>}

      <Button type="submit" disabled={busy}>
        {busy ? "Aguarde…" : mode === "signin" ? "Entrar" : "Criar conta"}
      </Button>
      <button
        type="button"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError("");
          setInfo("");
        }}
      >
        {mode === "signin" ? "Ainda não tenho conta" : "Já tenho conta"}
      </button>
    </form>
  );
}

function AccountPanel() {
  const status = useSyncExternalStore(subscribeCloudStatus, getCloudStatus, () => SERVER_CLOUD_STATUS);
  const [busy, setBusy] = useState(false);

  const savedAt = status.lastSavedAt
    ? new Date(status.lastSavedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : "";
  const line =
    status.state === "syncing"
      ? status.message || "Sincronizando…"
      : status.state === "error"
        ? status.message
        : status.state === "saved"
          ? `Tudo salvo na nuvem${savedAt ? ` às ${savedAt}` : ""}.`
          : "Conectado.";

  async function handleSignOut() {
    const confirmed = window.confirm(
      "Sair da conta? Seus textos continuam salvos na nuvem e serão removidos deste aparelho.",
    );
    if (!confirmed) return;
    setBusy(true);
    try {
      const result = await signOutFromAccount();
      if (result === "unsaved") {
        const force = window.confirm(
          "Não consegui salvar as últimas mudanças na nuvem. Sair mesmo assim? Os textos continuam neste aparelho.",
        );
        if (force) await signOutFromAccount({ force: true });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Minha conta</DialogTitle>
        <DialogDescription className="break-all">{status.email}</DialogDescription>
      </DialogHeader>

      <div
        className={`flex items-start gap-2 rounded-md border border-border p-3 text-sm ${
          status.state === "error" ? "text-destructive" : "text-muted-foreground"
        }`}
      >
        {status.state === "error" ? (
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0" />
        ) : status.state === "syncing" ? (
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
        ) : (
          <Cloud className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>{line}</span>
      </div>

      <Button variant="outline" disabled={busy || status.state === "syncing"} onClick={() => void syncNow()}>
        <RefreshCw /> Sincronizar agora
      </Button>
      <Button variant="ghost" disabled={busy} onClick={() => void handleSignOut()}>
        <LogOut /> Sair
      </Button>
    </div>
  );
}

export function AccountButton() {
  const status = useSyncExternalStore(subscribeCloudStatus, getCloudStatus, () => SERVER_CLOUD_STATUS);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    initCloudSync();
  }, []);

  const loggedIn = Boolean(status.email);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          aria-label={loggedIn ? "Minha conta" : "Entrar"}
          className="relative rounded-full p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <User className="h-5 w-5" />
          {loggedIn && (
            <span
              className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${
                status.state === "error" ? "bg-destructive" : "bg-primary"
              }`}
            />
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">{loggedIn ? <AccountPanel /> : <AuthForm />}</DialogContent>
    </Dialog>
  );
}
