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
  listCloudHistory,
  requestPasswordReset,
  restoreCloudHistory,
  signInWithGoogle,
  signInWithPassword,
  signOutFromAccount,
  signUpWithPassword,
  subscribeCloudStatus,
  syncNow,
  updatePassword,
  type CloudHistoryEntry,
} from "@/lib/cloud-sync";

function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function switchMode(next: "signin" | "signup" | "forgot") {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    const cleanEmail = email.trim();
    if (!cleanEmail || (mode !== "forgot" && !password)) {
      setError(mode === "forgot" ? "Preencha o e-mail." : "Preencha o e-mail e a senha.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const message = await signInWithPassword(cleanEmail, password);
        if (message) setError(message);
      } else if (mode === "signup") {
        const result = await signUpWithPassword(cleanEmail, password);
        if (result.error) setError(result.error);
        else if (result.needsConfirmation) {
          setInfo("Enviamos um e-mail de confirmação. Confirme e depois volte para entrar.");
        }
      } else {
        const message = await requestPasswordReset(cleanEmail);
        if (message) setError(message);
        else
          setInfo(
            "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.",
          );
      }
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setError("");
    setInfo("");
    setBusy(true);
    const message = await signInWithGoogle();
    // Se deu certo, o navegador sai desta página rumo ao Google.
    if (message) {
      setError(message);
      setBusy(false);
    }
  }

  const title =
    mode === "signin" ? "Entrar" : mode === "signup" ? "Criar conta" : "Recuperar senha";

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {mode === "forgot"
            ? "Informe o e-mail da conta e enviaremos um link para criar uma nova senha."
            : "Suas histórias ficam salvas na conta e acompanham você em outros aparelhos."}
        </DialogDescription>
      </DialogHeader>

      {mode !== "forgot" && (
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void google()}>
            Continuar com Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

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
      {mode !== "forgot" && (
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
            <p className="text-xs text-muted-foreground">Use pelo menos 6 caracteres.</p>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      {info && <p className="text-sm text-muted-foreground">{info}</p>}

      <Button type="submit" disabled={busy}>
        {busy
          ? "Aguarde…"
          : mode === "signin"
            ? "Entrar"
            : mode === "signup"
              ? "Criar conta"
              : "Enviar link"}
      </Button>

      <div className="grid gap-2 text-center">
        {mode === "signin" && (
          <button
            type="button"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
            onClick={() => switchMode("forgot")}
          >
            Esqueci minha senha
          </button>
        )}
        <button
          type="button"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          onClick={() =>
            switchMode(mode === "signup" ? "signin" : mode === "forgot" ? "signin" : "signup")
          }
        >
          {mode === "signin"
            ? "Ainda não tenho conta"
            : mode === "signup"
              ? "Já tenho conta"
              : "Voltar para entrar"}
        </button>
      </div>
    </form>
  );
}

function RecoveryForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As duas senhas não são iguais.");
      return;
    }
    setBusy(true);
    try {
      const message = await updatePassword(password);
      if (message) setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Criar nova senha</DialogTitle>
        <DialogDescription>Escolha a nova senha da tua conta.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="letria-new-password">Nova senha</Label>
        <Input
          id="letria-new-password"
          type="password"
          autoComplete="new-password"
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="letria-confirm-password">Repita a nova senha</Label>
        <Input
          id="letria-confirm-password"
          type="password"
          autoComplete="new-password"
          minLength={6}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Aguarde…" : "Salvar nova senha"}
      </Button>
    </form>
  );
}

function AccountPanel() {
  const status = useSyncExternalStore(
    subscribeCloudStatus,
    getCloudStatus,
    () => SERVER_CLOUD_STATUS,
  );
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<CloudHistoryEntry[] | null>(null);
  const [historyNotice, setHistoryNotice] = useState("");

  const savedAt = status.lastSavedAt
    ? new Date(status.lastSavedAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })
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

  async function loadHistory() {
    setBusy(true);
    setHistoryNotice("");
    try {
      const entries = await listCloudHistory();
      setHistory(entries);
      if (!entries.length) {
        setHistoryNotice(
          "Ainda não há versões anteriores. Elas aparecem depois que a nuvem for sobrescrita algumas vezes.",
        );
      }
    } catch {
      setHistoryNotice("Não consegui carregar o histórico da nuvem.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreEntry(entry: CloudHistoryEntry) {
    const when = new Date(entry.savedAt).toLocaleString("pt-BR");
    const confirmed = window.confirm(
      `Restaurar a versão de ${when}?\nIsso substitui os dados atuais deste aparelho (${entry.summary}).`,
    );
    if (!confirmed) return;
    setBusy(true);
    setHistoryNotice("");
    try {
      const result = await restoreCloudHistory(entry.id);
      setHistoryNotice(result.message);
      if (result.ok) {
        window.setTimeout(() => window.location.reload(), 600);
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

      <Button
        variant="outline"
        disabled={busy || status.state === "syncing"}
        onClick={() => void syncNow()}
      >
        <RefreshCw /> Sincronizar agora
      </Button>

      <div className="rounded-md border border-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm font-medium">Versões na nuvem</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => void loadHistory()}
          >
            {history ? "Atualizar lista" : "Ver histórico"}
          </Button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground">
          Até 5 cópias anteriores, criadas quando a nuvem é sobrescrita.
        </p>
        {historyNotice && <p className="mb-2 text-xs text-muted-foreground">{historyNotice}</p>}
        {history && history.length > 0 && (
          <ul className="grid gap-2">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {new Date(entry.savedAt).toLocaleString("pt-BR")}
                  </p>
                  <p className="text-muted-foreground">{entry.summary}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => void restoreEntry(entry)}
                >
                  Restaurar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button variant="ghost" disabled={busy} onClick={() => void handleSignOut()}>
        <LogOut /> Sair
      </Button>
    </div>
  );
}

export function AccountButton() {
  const status = useSyncExternalStore(
    subscribeCloudStatus,
    getCloudStatus,
    () => SERVER_CLOUD_STATUS,
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    initCloudSync();
  }, []);

  useEffect(() => {
    if (status.recovery) setOpen(true);
  }, [status.recovery]);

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
      <DialogContent className="max-w-sm">
        {status.recovery ? <RecoveryForm /> : loggedIn ? <AccountPanel /> : <AuthForm />}
      </DialogContent>
    </Dialog>
  );
}
