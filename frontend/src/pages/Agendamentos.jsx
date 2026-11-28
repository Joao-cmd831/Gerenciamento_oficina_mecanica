import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Plus, Search, Trash2, CalendarDays, Clock, CheckCircle2, Ban, ClipboardList, CreditCard } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { STATUS_AGENDAMENTO, erroMsg, formatarData, hora, moeda, selectClass } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { clienteId: "", veiculoId: "", data: "", horario: "", servicoIds: [] };

export default function Agendamentos() {
  const { isAdmin, clienteId: meuClienteId } = useAuth();

  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const [ag, vei, srv, cli] = await Promise.all([
      api.get(isAdmin ? "/agendamentos/detalhado" : "/agendamentos/meus"),
      api.get("/veiculos"),
      api.get("/servicos"),
      isAdmin ? api.get("/clientes") : Promise.resolve({ data: [] }),
    ]);
    return { agendamentos: ag.data, veiculos: vei.data, servicos: srv.data.filter((s) => s.ativo), clientes: cli.data };
  }, { agendamentos: [], veiculos: [], servicos: [], clientes: [] });

  const agendamentos = dados?.agendamentos || [];
  const veiculos = dados?.veiculos || [];
  const servicos = dados?.servicos || [];
  const clientes = dados?.clientes || [];

  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [horarios, setHorarios] = useState([]);
  const [buscandoHorarios, setBuscandoHorarios] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);

  const filtrados = useMemo(() => {
    const termo = pesquisa.toLowerCase();
    return agendamentos.filter((item) =>
      [item.clienteNome, item.veiculoDescricao, item.status, (item.servicos || []).map((s) => s.nome).join(" "), formatarData(item.dataAgendamento)]
        .some((valor) => String(valor ?? "").toLowerCase().includes(termo))
    );
  }, [agendamentos, pesquisa]);

  const pendentes = agendamentos.filter((i) => i.status === "PENDENTE").length;
  const confirmados = agendamentos.filter((i) => i.status === "CONFIRMADO").length;
  const concluidos = agendamentos.filter((i) => i.status === "CONCLUIDO").length;

  const clienteDoForm = isAdmin ? Number(formulario.clienteId) : meuClienteId;
  const veiculosDoCliente = veiculos.filter((v) => v.clienteId === clienteDoForm);
  const totalForm = servicos.filter((s) => formulario.servicoIds.includes(s.id)).reduce((t, s) => t + Number(s.preco), 0);

  function abrirCadastro() {
    setFormulario(formularioInicial);
    setHorarios([]);
    setMensagem("");
    setAberto(true);
  }

  async function escolherData(data) {
    setFormulario((f) => ({ ...f, data, horario: "" }));
    setHorarios([]);
    if (!data) return;
    setBuscandoHorarios(true);
    try {
      const r = await api.get("/agendamentos/disponibilidade", { params: { data } });
      setHorarios(r.data.horarios || []);
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível consultar os horários."));
    } finally {
      setBuscandoHorarios(false);
    }
  }

  function alternarServico(id) {
    setFormulario((f) => ({
      ...f,
      servicoIds: f.servicoIds.includes(id) ? f.servicoIds.filter((s) => s !== id) : [...f.servicoIds, id],
    }));
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    if (!clienteDoForm) return setMensagem(isAdmin ? "Selecione o cliente." : "Seu cadastro de cliente não foi encontrado.");
    if (!formulario.veiculoId) return setMensagem("Selecione o veículo.");
    if (!formulario.servicoIds.length) return setMensagem("Escolha pelo menos um serviço.");
    if (!formulario.data || !formulario.horario) return setMensagem("Escolha a data e o horário.");
    setSalvando(true);
    try {
      await api.post("/agendamentos", {
        dataAgendamento: formulario.data,
        horario: formulario.horario.length === 5 ? `${formulario.horario}:00` : formulario.horario,
        clienteId: clienteDoForm,
        veiculoId: Number(formulario.veiculoId),
        servicoIds: formulario.servicoIds,
      });
      setAberto(false);
      setAviso("");
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  async function executar(acao, sucesso) {
    setAviso("");
    try {
      await acao();
      await recarregar(true);
      if (sucesso) setAviso({ tipo: "ok", texto: sucesso });
    } catch (e) {
      setAviso({ tipo: "erro", texto: erroMsg(e) });
    }
  }

  const mudarStatus = (item, status, ok) => executar(() => api.patch(`/agendamentos/${item.id}/status`, { status }), ok);
  const cancelar = (item) => window.confirm("Deseja cancelar este agendamento?") && executar(() => api.patch(`/agendamentos/${item.id}/cancelar`), "Agendamento cancelado.");
  const gerarOs = (item) => executar(() => api.post(`/ordens-servico/de-agendamento/${item.id}`), "Ordem de serviço gerada. Veja em Ordens de Serviço.");
  const excluir = (item) => window.confirm("Deseja excluir este agendamento?") && executar(() => api.delete(`/agendamentos/${item.id}`), "Agendamento excluído.");

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Agendamentos" subtitulo={isAdmin ? "Acompanhe e organize os atendimentos da oficina." : "Agende serviços para o seu veículo."}>
        <Button onClick={abrirCadastro}><Plus className="mr-2 size-4" />Novo agendamento</Button>
      </Cabecalho>

      {!aberto && <Aviso tipo={aviso?.tipo}>{aviso?.texto || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Total" valor={agendamentos.length} descricao="Agendamentos" icone={CalendarDays} />
        <Indicador titulo="Pendentes" valor={pendentes} descricao="Aguardando confirmação" icone={Clock} />
        <Indicador titulo="Confirmados" valor={confirmados} descricao="Atendimentos marcados" icone={CheckCircle2} />
        <Indicador titulo="Concluídos" valor={concluidos} descricao="Atendimentos finalizados" icone={CheckCircle2} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agendamentos cadastrados</CardTitle>
          <CardDescription>Consulte datas, horários, veículos, serviços e valores.</CardDescription>
          <div className="relative pt-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar agendamento..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {isAdmin && <TableHead>Cliente</TableHead>}
                  <TableHead>Veículo</TableHead><TableHead>Serviços</TableHead><TableHead>Data</TableHead><TableHead>Horário</TableHead>
                  <TableHead>Valor</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length ? filtrados.map((item) => {
                  const ativo = item.status === "PENDENTE" || item.status === "CONFIRMADO";
                  return (
                  <TableRow key={item.id}>
                    {isAdmin && <TableCell className="font-medium">{item.clienteNome}</TableCell>}
                    <TableCell>{item.veiculoDescricao}</TableCell>
                    <TableCell className="max-w-[220px] truncate">{(item.servicos || []).map((s) => s.nome).join(", ")}</TableCell>
                    <TableCell>{formatarData(item.dataAgendamento)}</TableCell>
                    <TableCell>{hora(item.horario)}</TableCell>
                    <TableCell>
                      {moeda(item.valorTotal)}
                      {item.pago ? <span className="ml-1 text-xs text-emerald-400">pago</span> : item.saldo > 0 && Number(item.valorPago) > 0 ? <span className="ml-1 text-xs text-muted-foreground">saldo {moeda(item.saldo)}</span> : null}
                    </TableCell>
                    <TableCell><Badge variant={STATUS_AGENDAMENTO[item.status]?.variant ?? "secondary"}>{STATUS_AGENDAMENTO[item.status]?.label ?? item.status}</Badge></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        {isAdmin && item.status === "PENDENTE" && <Button size="sm" onClick={() => mudarStatus(item, "CONFIRMADO", "Agendamento confirmado.")}>Confirmar</Button>}
                        {isAdmin && item.status === "CONFIRMADO" && <Button size="sm" variant="outline" onClick={() => mudarStatus(item, "CONCLUIDO", "Agendamento concluído.")}>Concluir</Button>}
                        {isAdmin && ativo && !item.ordemServicoId && <Button size="sm" variant="outline" onClick={() => gerarOs(item)}><ClipboardList className="mr-1 size-4" />Gerar OS</Button>}
                        {!isAdmin && ativo && !item.pago && !item.ordemServicoId && <Link to="/pagamentos" className={buttonVariants({ variant: "outline", size: "sm" })}><CreditCard className="mr-1 size-4" />Pagar</Link>}
                        {ativo && <Button size="icon" variant="outline" onClick={() => cancelar(item)} aria-label="Cancelar agendamento" title="Cancelar"><Ban className="size-4" /></Button>}
                        {isAdmin && item.status === "CANCELADO" && <Button size="icon" variant="outline" onClick={() => excluir(item)} aria-label="Excluir agendamento"><Trash2 className="size-4" /></Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                  );
                }) : (
                  <TableRow><TableCell colSpan={isAdmin ? 8 : 7} className="h-28 text-center text-muted-foreground">
                    {pesquisa ? "Nenhum agendamento encontrado." : "Nenhum agendamento cadastrado. Clique em Novo agendamento para começar."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo agendamento</DialogTitle>
            <DialogDescription>Escolha o veículo, os serviços e um horário disponível.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Aviso>{mensagem}</Aviso></div>
              {isAdmin && (
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="cliente">Cliente</Label>
                  <select id="cliente" className={selectClass} value={formulario.clienteId} onChange={(e) => setFormulario({ ...formulario, clienteId: e.target.value, veiculoId: "" })}>
                    <option value="">Selecione...</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
              )}
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="veiculo">Veículo</Label>
                <select id="veiculo" className={selectClass} value={formulario.veiculoId} onChange={(e) => setFormulario({ ...formulario, veiculoId: e.target.value })}>
                  <option value="">{veiculosDoCliente.length ? "Selecione..." : "Nenhum veículo cadastrado"}</option>
                  {veiculosDoCliente.map((v) => <option key={v.id} value={v.id}>{v.marca} {v.modelo} - {v.placa}</option>)}
                </select>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label>Serviços</Label>
                <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                  {servicos.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-sm hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <input type="checkbox" className="accent-[oklch(0.62_0.2_255)]" checked={formulario.servicoIds.includes(s.id)} onChange={() => alternarServico(s.id)} />
                        {s.nome}
                      </span>
                      <span className="text-xs text-muted-foreground">{moeda(s.preco)}</span>
                    </label>
                  ))}
                  {!servicos.length && <p className="text-sm text-muted-foreground">Nenhum serviço ativo.</p>}
                </div>
                <p className="text-right text-sm">Total: <strong>{moeda(totalForm)}</strong></p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="data">Data</Label>
                <Input id="data" type="date" min={new Date().toISOString().slice(0, 10)} value={formulario.data} onChange={(e) => escolherData(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="horario">Horário</Label>
                <select id="horario" className={selectClass} value={formulario.horario} onChange={(e) => setFormulario({ ...formulario, horario: e.target.value })} disabled={!formulario.data || buscandoHorarios}>
                  <option value="">{buscandoHorarios ? "Buscando..." : formulario.data ? "Selecione..." : "Escolha a data"}</option>
                  {horarios.map((h) => <option key={h.horario} value={h.horario} disabled={!h.disponivel}>{h.horario}{h.disponivel ? "" : " (indisponível)"}</option>)}
                </select>
                {formulario.data && !buscandoHorarios && !horarios.some((h) => h.disponivel) && <p className="text-xs text-muted-foreground">Sem horários nesta data. Tente outro dia.</p>}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>Agendar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
