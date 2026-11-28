import { Link } from "react-router";
import { Users, CarFront, CalendarDays, ClipboardList, Package, CreditCard, Wallet, Clock, CheckCircle2, Bell } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { STATUS_AGENDAMENTO, STATUS_OS, formatarData, formatarDataHora, hora, moeda } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

function Barras({ itens }) {
  const max = Math.max(1, ...itens.map((i) => i.quantidade));
  if (!itens.length) return <p className="py-6 text-center text-sm text-muted-foreground">Ainda sem dados.</p>;
  return (
    <div className="space-y-3">
      {itens.map((i) => (
        <div key={i.nome}>
          <div className="mb-1 flex justify-between text-sm"><span>{i.nome}</span><span className="text-muted-foreground">{i.quantidade}</span></div>
          <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(i.quantidade / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Notificacoes({ itens }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="size-4 text-primary" />Últimas notificações</CardTitle></CardHeader>
      <CardContent>
        {itens?.length ? (
          <ul className="divide-y">
            {itens.map((n) => (
              <li key={n.id} className="py-2">
                <p className="text-sm font-medium">{n.titulo}</p>
                <p className="text-xs text-muted-foreground">{n.mensagem}</p>
                <p className="text-xs text-muted-foreground/70">{formatarDataHora(n.dataCriacao)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma notificação.</p>}
      </CardContent>
    </Card>
  );
}

function ListaAgendamentos({ titulo, itens, admin }) {
  return (
    <Card>
      <CardHeader><CardTitle>{titulo}</CardTitle><CardDescription>Próximos atendimentos</CardDescription></CardHeader>
      <CardContent>
        {itens?.length ? (
          <ul className="divide-y">
            {itens.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{admin ? a.clienteNome : a.veiculoDescricao}</p>
                  <p className="truncate text-xs text-muted-foreground">{admin ? a.veiculoDescricao + " · " : ""}{formatarData(a.dataAgendamento)} às {hora(a.horario)}</p>
                </div>
                <Badge variant={STATUS_AGENDAMENTO[a.status]?.variant ?? "secondary"}>{STATUS_AGENDAMENTO[a.status]?.label ?? a.status}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="py-6 text-center text-sm text-muted-foreground">Nenhum agendamento.</p>}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { usuario, isAdmin } = useAuth();
  const { dados: d, carregando, erro } = useCarregar(async () => (await api.get("/dashboard")).data, null, 30000);

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo={`Olá, ${usuario?.nome?.split(" ")[0] || "bem-vindo"}!`} subtitulo={isAdmin ? "Visão geral da oficina." : "Acompanhe seus veículos, serviços e pagamentos."} />
      <Aviso>{erro}</Aviso>
      {carregando && !d ? <Carregando /> : d && isAdmin ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador titulo="Clientes" valor={d.clientes} descricao="Cadastrados" icone={Users} />
            <Indicador titulo="Veículos" valor={d.veiculos} descricao="Cadastrados" icone={CarFront} />
            <Indicador titulo="Agendamentos" valor={d.agendamentos} descricao={`${d.agendamentosPendentes} pendente(s)`} icone={CalendarDays} />
            <Indicador titulo="Ordens de serviço" valor={(d.ordensAbertas ?? 0) + (d.ordensEmAndamento ?? 0)} descricao={`${d.ordensAbertas} aberta(s) · ${d.ordensEmAndamento} em andamento`} icone={ClipboardList} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador titulo="Concluídas" valor={d.ordensConcluidas} descricao="Ordens finalizadas" icone={CheckCircle2} />
            <Indicador titulo="Estoque baixo" valor={d.estoqueBaixo} descricao="Peças no mínimo" icone={Package} destaque={d.estoqueBaixo > 0} />
            <Indicador titulo="Pagamentos recebidos" valor={d.pagamentosRecebidos} descricao="Confirmados pelo Mercado Pago" icone={CreditCard} />
            <Indicador titulo="Total recebido" valor={moeda(d.totalRecebido)} descricao="Soma dos pagamentos" icone={Wallet} destaque />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Serviços mais procurados</CardTitle><CardDescription>Ranking por agendamentos</CardDescription></CardHeader>
              <CardContent><Barras itens={d.servicosMaisProcurados || []} /></CardContent>
            </Card>
            <ListaAgendamentos titulo="Agendamentos recentes" itens={d.agendamentosRecentes} admin />
          </div>
          <Notificacoes itens={d.ultimasNotificacoes} />
        </>
      ) : d ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador titulo="Meus veículos" valor={d.veiculos} descricao="Cadastrados" icone={CarFront} />
            <Indicador titulo="Agendamentos pendentes" valor={d.agendamentosPendentes} descricao="Aguardando confirmação" icone={Clock} />
            <Indicador titulo="Em andamento" valor={d.ordensEmAndamento} descricao={`${d.ordensConcluidas} concluída(s)`} icone={ClipboardList} />
            <Indicador titulo="Valor pendente" valor={moeda(d.valorPendente)} descricao={`Já pago: ${moeda(d.totalPago)}`} icone={Wallet} destaque={Number(d.valorPendente) > 0} />
          </div>
          {Number(d.valorPendente) > 0 && (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="flex flex-col items-start justify-between gap-3 pt-6 sm:flex-row sm:items-center">
                <p className="text-sm">Você tem <strong>{moeda(d.valorPendente)}</strong> a pagar. Pague com segurança pelo Mercado Pago.</p>
                <Link to="/pagamentos" className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/80">Ir para pagamentos</Link>
              </CardContent>
            </Card>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <ListaAgendamentos titulo="Próximo agendamento" itens={d.proximoAgendamento ? [d.proximoAgendamento] : []} />
            <Card>
              <CardHeader><CardTitle>Ordens recentes</CardTitle><CardDescription>Acompanhe o andamento</CardDescription></CardHeader>
              <CardContent>
                {d.ordensRecentes?.length ? (
                  <ul className="divide-y">
                    {d.ordensRecentes.map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <div><p className="font-medium">{o.numero} · {o.veiculoDescricao}</p><p className="text-xs text-muted-foreground">{moeda(o.valorTotal)}</p></div>
                        <Badge variant={STATUS_OS[o.status]?.variant ?? "secondary"}>{STATUS_OS[o.status]?.label ?? o.status}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma ordem de serviço.</p>}
              </CardContent>
            </Card>
          </div>
          <Notificacoes itens={d.ultimasNotificacoes} />
        </>
      ) : null}
    </div>
  );
}
