import { Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Cabeçalho padrão das páginas (título, subtítulo e ações à direita).
export function Cabecalho({ titulo, subtitulo, children }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">{titulo}</h2>
        {subtitulo && (
          <p className="text-sm text-muted-foreground">{subtitulo}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

// Cartão de indicador (mesmo visual dos cards já usados nas telas).
export function Indicador({ titulo, valor, descricao, icone: Icone, destaque }) {
  return (
    <Card className={destaque ? "border-primary/40 bg-primary/5" : ""}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">{titulo}</CardTitle>
        {Icone && <Icone className="size-4 text-primary" />}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{valor}</div>
        {descricao && (
          <p className="text-xs text-muted-foreground">{descricao}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function Carregando({ texto = "Carregando..." }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      {texto}
    </div>
  );
}

// Faixa de aviso: tipo "erro" ou "ok".
export function Aviso({ tipo = "erro", children }) {
  if (!children) return null;
  const cor =
    tipo === "ok"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : "border-destructive/30 bg-destructive/10 text-destructive";
  return (
    <div className={`rounded-md border px-3 py-2 text-sm ${cor}`} role="alert">
      {children}
    </div>
  );
}

export function LinhaVazia({ colunas, texto }) {
  return (
    <tr>
      <td colSpan={colunas} className="h-28 text-center text-sm text-muted-foreground">
        {texto}
      </td>
    </tr>
  );
}
