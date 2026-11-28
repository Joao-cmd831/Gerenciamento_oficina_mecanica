import { BarChart3, Wallet, Star, ClipboardList } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/services/api";
import { useCarregar } from "@/lib/useCarregar";
import { STATUS_OS, moeda } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

function mesRotulo(m) {
  const [a, mes] = String(m).split("-");
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${nomes[Number(mes) - 1] || mes}/${String(a).slice(2)}`;
}

export default function Relatorios() {
  const { dados: d, carregando, erro } = useCarregar(async () => (await api.get("/relatorios")).data, null);

  if (carregando && !d) return <Carregando />;
  const receita = d?.receitaPorMes || [];
  const maxReceita = Math.max(1, ...receita.map((r) => Number(r.total)));
  const servicos = d?.servicosMaisProcurados || [];
  const maxServ = Math.max(1, ...servicos.map((s) => s.quantidade));
  const status = Object.entries(d?.ordensPorStatus || {});
  const totalOs = status.reduce((t, [, n]) => t + n, 0);

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Relatórios" subtitulo="Receita, ordens de serviço e serviços mais procurados." />
      <Aviso>{erro}</Aviso>
      {d && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Indicador titulo="Total recebido" valor={moeda(d.totalRecebido)} descricao="Pagamentos aprovados" icone={Wallet} destaque />
            <Indicador titulo="Ordens de serviço" valor={totalOs} descricao="Em todos os status" icone={ClipboardList} />
            <Indicador titulo="Avaliação média" valor={d.mediaAvaliacoes ? Number(d.mediaAvaliacoes).toFixed(1) + " ★" : "—"} descricao="Dada pelos clientes" icone={Star} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="size-4 text-primary" />Receita por mês</CardTitle><CardDescription>Últimos 6 meses</CardDescription></CardHeader>
              <CardContent>
                {receita.length ? (
                  <div className="flex h-48 items-end gap-3">
                    {receita.map((r) => (
                      <div key={r.mes} className="flex flex-1 flex-col items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">{moeda(r.total)}</span>
                        <div className="w-full rounded-t-md bg-primary" style={{ height: `${Math.max(4, (Number(r.total) / maxReceita) * 140)}px` }} />
                        <span className="text-xs">{mesRotulo(r.mes)}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="py-10 text-center text-sm text-muted-foreground">Sem pagamentos ainda.</p>}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Ordens por status</CardTitle><CardDescription>Distribuição atual</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                {status.map(([s, n]) => (
                  <div key={s}>
                    <div className="mb-1 flex justify-between text-sm"><span>{STATUS_OS[s]?.label ?? s}</span><span className="text-muted-foreground">{n}</span></div>
                    <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${totalOs ? (n / totalOs) * 100 : 0}%` }} /></div>
                  </div>
                ))}
                {!status.length && <p className="py-10 text-center text-sm text-muted-foreground">Sem ordens ainda.</p>}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle>Serviços mais procurados</CardTitle><CardDescription>Ranking por quantidade</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {servicos.map((s) => (
                <div key={s.nome}>
                  <div className="mb-1 flex justify-between text-sm"><span>{s.nome}</span><span className="text-muted-foreground">{s.quantidade}</span></div>
                  <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(s.quantidade / maxServ) * 100}%` }} /></div>
                </div>
              ))}
              {!servicos.length && <p className="py-6 text-center text-sm text-muted-foreground">Ainda sem dados.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
