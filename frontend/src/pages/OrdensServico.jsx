import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Plus, Search, Pencil, Eye, ClipboardList, Clock, CheckCircle2, DollarSign, Star, CreditCard } from "lucide-react";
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
import { STATUS_OS, erroMsg, formatarData, moeda, selectClass } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { clienteId: "", veiculoId: "", servicos: {}, pecas: {} };

export default function OrdensServico() {
  const { isAdmin } = useAuth();

  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const [os, vei, srv, cli, pec] = await Promise.all([
      api.get("/ordens-servico"),
      isAdmin ? api.get("/veiculos") : Promise.resolve({ data: [] }),
      isAdmin ? api.get("/servicos") : Promise.resolve({ data: [] }),
      isAdmin ? api.get("/clientes") : Promise.resolve({ data: [] }),
      isAdmin ? api.get("/pecas") : Promise.resolve({ data: [] }),
    ]);
    return { ordens: os.data, veiculos: vei.data, servicos: srv.data.filter((s) => s.ativo), clientes: cli.data, pecas: pec.data };
  }, { ordens: [], veiculos: [], servicos: [], clientes: [], pecas: [] });

  const ordens = dados?.ordens || [];
  const veiculos = dados?.veiculos || [];
  const servicos = dados?.servicos || [];
  const clientes = dados?.clientes || [];
  const pecas = dados?.pecas || [];

  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mensagem, setMensagem] = useState("");
  const [aviso, setAviso] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [detalhe, setDetalhe] = useState(null);
  const [avaliando, setAvaliando] = useState(null);
  const [avaliacao, setAvaliacao] = useState({ nota: 5, comentario: "" });

  const filtradas = useMemo(() => {
    const termo = pesquisa.toLowerCase();
    return ordens.filter((o) =>
      [o.numero, o.clienteNome, o.veiculoDescricao, o.status, (o.servicos || []).map((s) => s.nome).join(" ")]
        .some((valor) => String(valor ?? "").toLowerCase().includes(termo))
    );
  }, [ordens, pesquisa]);

  const abertas = ordens.filter((i) => i.status === "ABERTA").length;
  const andamento = ordens.filter((i) => i.status === "EM_ANDAMENTO").length;
  const concluidas = ordens.filter((i) => i.status === "CONCLUIDA").length;
  const valorTotal = ordens.filter((i) => i.status !== "CANCELADA").reduce((t, i) => t + Number(i.valorTotal), 0);

  const veiculosDoCliente = veiculos.filter((v) => String(v.clienteId) === String(formulario.clienteId));

  const totalForm =
    servicos.reduce((t, s) => t + Number(s.preco) * (formulario.servicos[s.id] || 0), 0) +
    pecas.reduce((t, p) => t + Number(p.preco) * (formulario.pecas[p.id] || 0), 0);

  function abrirCadastro() {
    setEditando(null);
    setFormulario(formularioInicial);
    setMensagem("");
    setAberto(true);
  }

  function abrirEdicao(o) {
    setEditando(o);
    setFormulario({
      clienteId: String(o.clienteId),
      veiculoId: String(o.veiculoId),
      servicos: Object.fromEntries((o.servicos || []).map((s) => [s.servicoId, s.quantidade])),
      pecas: Object.fromEntries((o.pecas || []).map((p) => [p.pecaId, p.quantidade])),
    });
    setMensagem("");
    setAberto(true);
  }

  function definirQtd(tipo, id, valor) {
    const qtd = Math.max(0, Number(valor) || 0);
    setFormulario((f) => {
      const novo = { ...f[tipo] };
      if (qtd === 0) delete novo[id];
      else novo[id] = qtd;
      return { ...f, [tipo]: novo };
    });
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    if (!formulario.clienteId || !formulario.veiculoId) return setMensagem("Selecione o cliente e o veículo.");
    const itensServico = Object.entries(formulario.servicos).map(([id, quantidade]) => ({ servicoId: Number(id), quantidade }));
    const itensPeca = Object.entries(formulario.pecas).map(([id, quantidade]) => ({ pecaId: Number(id), quantidade }));
    if (!itensServico.length && !itensPeca.length) return setMensagem("Inclua pelo menos um serviço ou peça.");
    const corpo = {
      clienteId: Number(formulario.clienteId),
      veiculoId: Number(formulario.veiculoId),
      agendamentoId: editando?.agendamentoId ?? null,
      servicos: itensServico,
      pecas: itensPeca,
    };
    setSalvando(true);
    try {
      if (editando) await api.put(`/ordens-servico/${editando.id}`, corpo);
      else await api.post("/ordens-servico", corpo);
      setAberto(false);
      setEditando(null);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  async function mudarStatus(o, status, ok) {
    setAviso(null);
    try {
      await api.patch(`/ordens-servico/${o.id}/status`, { status });
      await recarregar(true);
      setAviso({ tipo: "ok", texto: ok });
    } catch (e) {
      setAviso({ tipo: "erro", texto: erroMsg(e) });
    }
  }

  async function enviarAvaliacao(event) {
    event.preventDefault();
    try {
      await api.post("/avaliacoes", { ordemServicoId: avaliando.id, nota: avaliacao.nota, comentario: avaliacao.comentario.trim() });
      setAvaliando(null);
      setAviso({ tipo: "ok", texto: "Obrigado pela avaliação!" });
      await recarregar(true);
    } catch (e) {
      setAviso({ tipo: "erro", texto: erroMsg(e) });
    }
  }

  const editavel = (o) => o.status === "ABERTA" || o.status === "EM_ANDAMENTO";

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Ordens de Serviço" subtitulo="Controle os serviços realizados e o andamento dos atendimentos.">
        {isAdmin && <Button onClick={abrirCadastro}><Plus className="mr-2 size-4" />Nova ordem</Button>}
      </Cabecalho>

      {!aberto && <Aviso tipo={aviso?.tipo}>{aviso?.texto || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Total de ordens" valor={ordens.length} descricao="Ordens cadastradas" icone={ClipboardList} />
        <Indicador titulo="Abertas" valor={abertas} descricao="Aguardando atendimento" icone={Clock} />
        <Indicador titulo="Em andamento" valor={andamento} descricao="Serviços em execução" icone={Clock} />
        <Indicador titulo="Concluídas" valor={concluidas} descricao="Serviços finalizados" icone={CheckCircle2} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ordens cadastradas</CardTitle>
          <CardDescription>Consulte clientes, veículos, serviços e valores das ordens.</CardDescription>
          <div className="relative pt-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar por número, cliente ou veículo..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>{isAdmin && <TableHead>Cliente</TableHead>}<TableHead>Veículo</TableHead><TableHead>Serviços</TableHead>
                  <TableHead>Abertura</TableHead><TableHead>Valor</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtradas.length ? filtradas.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.numero}</TableCell>
                    {isAdmin && <TableCell>{o.clienteNome}</TableCell>}
                    <TableCell>{o.veiculoDescricao}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{(o.servicos || []).map((s) => s.nome).join(", ") || "-"}</TableCell>
                    <TableCell>{formatarData(o.dataAbertura)}</TableCell>
                    <TableCell>
                      {moeda(o.valorTotal)}
                      {o.pago ? <span className="ml-1 text-xs text-emerald-400">pago</span> : null}
                    </TableCell>
                    <TableCell><Badge variant={STATUS_OS[o.status]?.variant ?? "secondary"}>{STATUS_OS[o.status]?.label ?? o.status}</Badge></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="icon" onClick={() => setDetalhe(o)} aria-label="Ver detalhes"><Eye className="size-4" /></Button>
                        {isAdmin && editavel(o) && <Button variant="outline" size="icon" onClick={() => abrirEdicao(o)} aria-label="Editar ordem"><Pencil className="size-4" /></Button>}
                        {isAdmin && o.status === "ABERTA" && <Button size="sm" onClick={() => mudarStatus(o, "EM_ANDAMENTO", "Ordem em andamento.")}>Iniciar</Button>}
                        {isAdmin && o.status === "EM_ANDAMENTO" && <Button size="sm" onClick={() => mudarStatus(o, "CONCLUIDA", "Ordem concluída.")}>Concluir</Button>}
                        {isAdmin && editavel(o) && <Button size="sm" variant="outline" onClick={() => window.confirm("Cancelar esta ordem?") && mudarStatus(o, "CANCELADA", "Ordem cancelada.")}>Cancelar</Button>}
                        {!isAdmin && o.status !== "CANCELADA" && !o.pago && <Link to="/pagamentos" className={buttonVariants({ size: "sm" })}><CreditCard className="mr-1 size-4" />Pagar</Link>}
                        {!isAdmin && o.status === "CONCLUIDA" && !o.avaliacao && <Button size="sm" variant="outline" onClick={() => { setAvaliacao({ nota: 5, comentario: "" }); setAvaliando(o); }}><Star className="mr-1 size-4" />Avaliar</Button>}
                      </div>
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={isAdmin ? 8 : 7} className="h-28 text-center text-muted-foreground">
                    {pesquisa ? "Nenhuma ordem encontrada." : isAdmin ? "Nenhuma ordem cadastrada. Clique em Nova ordem para começar." : "Você ainda não possui ordens de serviço."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
        <div className="flex items-center justify-end gap-2 border-t px-6 py-4">
          <DollarSign className="size-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Valor total das ordens não canceladas:</span>
          <strong className="text-sm">{moeda(valorTotal)}</strong>
        </div>
      </Card>

      {/* Criar / editar (administrador) */}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? `Editar ${editando.numero}` : "Nova ordem de serviço"}</DialogTitle>
            <DialogDescription>Escolha o cliente, o veículo e informe serviços e peças utilizados.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Aviso>{mensagem}</Aviso></div>
              <div className="grid gap-2">
                <Label htmlFor="cliente">Cliente</Label>
                <select id="cliente" className={selectClass} value={formulario.clienteId} disabled={!!editando} onChange={(e) => setFormulario({ ...formulario, clienteId: e.target.value, veiculoId: "" })}>
                  <option value="">Selecione...</option>
                  {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="veiculo">Veículo</Label>
                <select id="veiculo" className={selectClass} value={formulario.veiculoId} disabled={!!editando} onChange={(e) => setFormulario({ ...formulario, veiculoId: e.target.value })}>
                  <option value="">Selecione...</option>
                  {veiculosDoCliente.map((v) => <option key={v.id} value={v.id}>{v.marca} {v.modelo} - {v.placa}</option>)}
                </select>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label>Serviços (quantidade)</Label>
                <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                  {servicos.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{s.nome} <span className="text-xs text-muted-foreground">{moeda(s.preco)}</span></span>
                      <Input type="number" min="0" className="h-8 w-16" value={formulario.servicos[s.id] ?? ""} placeholder="0" onChange={(e) => definirQtd("servicos", s.id, e.target.value)} />
                    </div>
                  ))}
                  {!servicos.length && <p className="text-sm text-muted-foreground">Nenhum serviço ativo.</p>}
                </div>
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label>Peças (quantidade)</Label>
                <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                  {pecas.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate">{p.nome} <span className="text-xs text-muted-foreground">{moeda(p.preco)} · estoque {p.quantidadeEstoque}</span></span>
                      <Input type="number" min="0" className="h-8 w-16" value={formulario.pecas[p.id] ?? ""} placeholder="0" onChange={(e) => definirQtd("pecas", p.id, e.target.value)} />
                    </div>
                  ))}
                  {!pecas.length && <p className="text-sm text-muted-foreground">Nenhuma peça cadastrada.</p>}
                </div>
              </div>
              <p className="text-right text-sm sm:col-span-2">Valor total estimado: <strong>{moeda(totalForm)}</strong></p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{editando ? "Salvar alterações" : "Cadastrar ordem"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detalhes */}
      <Dialog open={!!detalhe} onOpenChange={(v) => !v && setDetalhe(null)}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          {detalhe && (
            <>
              <DialogHeader>
                <DialogTitle>{detalhe.numero}</DialogTitle>
                <DialogDescription>{detalhe.clienteNome} · {detalhe.veiculoDescricao}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><Badge variant={STATUS_OS[detalhe.status]?.variant}>{STATUS_OS[detalhe.status]?.label}</Badge></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Abertura</span><span>{formatarData(detalhe.dataAbertura)}</span></div>
                {detalhe.dataFinalizacao && <div className="flex justify-between"><span className="text-muted-foreground">Finalização</span><span>{formatarData(detalhe.dataFinalizacao)}</span></div>}
                <div>
                  <p className="mb-1 font-medium">Serviços</p>
                  {(detalhe.servicos || []).length ? detalhe.servicos.map((s) => (
                    <div key={s.servicoId} className="flex justify-between border-b py-1"><span>{s.quantidade}x {s.nome}</span><span>{moeda(s.precoUnitario * s.quantidade)}</span></div>
                  )) : <p className="text-muted-foreground">Nenhum serviço.</p>}
                </div>
                <div>
                  <p className="mb-1 font-medium">Peças</p>
                  {(detalhe.pecas || []).length ? detalhe.pecas.map((p) => (
                    <div key={p.pecaId} className="flex justify-between border-b py-1"><span>{p.quantidade}x {p.nome}</span><span>{moeda(p.precoUnitario * p.quantidade)}</span></div>
                  )) : <p className="text-muted-foreground">Nenhuma peça.</p>}
                </div>
                <div className="flex justify-between text-base"><span className="font-medium">Total</span><strong>{moeda(detalhe.valorTotal)}</strong></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Pago</span><span>{moeda(detalhe.valorPago)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Saldo</span><span>{moeda(detalhe.saldo)}</span></div>
                {detalhe.avaliacao && (
                  <div className="rounded-md border p-3">
                    <p className="font-medium">Avaliação: {"★".repeat(detalhe.avaliacao.nota)}{"☆".repeat(5 - detalhe.avaliacao.nota)}</p>
                    {detalhe.avaliacao.comentario && <p className="text-muted-foreground">{detalhe.avaliacao.comentario}</p>}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Avaliar */}
      <Dialog open={!!avaliando} onOpenChange={(v) => !v && setAvaliando(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Avaliar {avaliando?.numero}</DialogTitle>
            <DialogDescription>Conte como foi o atendimento.</DialogDescription>
          </DialogHeader>
          <form onSubmit={enviarAvaliacao}>
            <div className="grid gap-4 py-4">
              <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setAvaliacao({ ...avaliacao, nota: n })} aria-label={`${n} estrelas`}>
                    <Star className={`size-8 ${n <= avaliacao.nota ? "fill-primary text-primary" : "text-muted-foreground"}`} />
                  </button>
                ))}
              </div>
              <div className="grid gap-2"><Label htmlFor="comentario">Comentário (opcional)</Label><Input id="comentario" maxLength={500} value={avaliacao.comentario} onChange={(e) => setAvaliacao({ ...avaliacao, comentario: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAvaliando(null)}>Cancelar</Button>
              <Button type="submit">Enviar avaliação</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
