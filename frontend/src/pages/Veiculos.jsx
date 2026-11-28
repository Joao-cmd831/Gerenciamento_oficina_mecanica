import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, CarFront } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, maskPlaca, selectClass } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { marca: "", modelo: "", ano: "", placa: "", cor: "", clienteId: "" };

export default function Veiculos() {
  const { isAdmin } = useAuth();
  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const [v, c] = await Promise.all([
      api.get("/veiculos"),
      isAdmin ? api.get("/clientes") : Promise.resolve({ data: [] }),
    ]);
    return { veiculos: v.data, clientes: c.data };
  }, { veiculos: [], clientes: [] });

  const veiculos = dados?.veiculos || [];
  const clientes = dados?.clientes || [];
  const nomeCliente = (id) => clientes.find((c) => c.id === id)?.nome || "-";

  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mensagem, setMensagem] = useState("");
  const [salvando, setSalvando] = useState(false);

  const filtrados = useMemo(() => {
    const termo = pesquisa.toLowerCase();
    return veiculos.filter((item) =>
      [item.marca, item.modelo, item.placa, item.cor, item.ano, nomeCliente(item.clienteId)].some((valor) => String(valor ?? "").toLowerCase().includes(termo))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veiculos, clientes, pesquisa]);

  function abrirCadastro() {
    setEditando(null);
    setFormulario(formularioInicial);
    setMensagem("");
    setAberto(true);
  }

  function abrirEdicao(item) {
    setEditando(item);
    setFormulario({ marca: item.marca, modelo: item.modelo, ano: item.ano ?? "", placa: item.placa, cor: item.cor || "", clienteId: String(item.clienteId) });
    setMensagem("");
    setAberto(true);
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    if (!formulario.marca.trim() || !formulario.modelo.trim() || !formulario.placa.trim()) {
      return setMensagem("Informe marca, modelo e placa.");
    }
    if (isAdmin && !editando && !formulario.clienteId) return setMensagem("Selecione o cliente.");
    const ano = formulario.ano === "" ? null : Number(formulario.ano);
    const corpo = {
      placa: formulario.placa.trim(),
      marca: formulario.marca.trim(),
      modelo: formulario.modelo.trim(),
      ano,
      cor: formulario.cor.trim(),
    };
    setSalvando(true);
    try {
      if (editando) {
        await api.put(`/veiculos/${editando.id}`, isAdmin ? { ...corpo, clienteId: editando.clienteId } : corpo);
      } else {
        await api.post("/veiculos", isAdmin ? { ...corpo, clienteId: Number(formulario.clienteId) } : corpo);
      }
      setAberto(false);
      setEditando(null);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id) {
    if (!window.confirm("Deseja excluir este veículo?")) return;
    try {
      await api.delete(`/veiculos/${id}`);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível excluir o veículo."));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo={isAdmin ? "Veículos" : "Meus Veículos"} subtitulo={isAdmin ? "Gerencie os veículos dos clientes." : "Cadastre e acompanhe os seus veículos."}>
        <Button onClick={abrirCadastro}><Plus className="mr-2 size-4" />Novo veículo</Button>
      </Cabecalho>

      {!aberto && <Aviso>{mensagem || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Indicador titulo="Total de veículos" valor={veiculos.length} descricao="Veículos cadastrados" icone={CarFront} />
        <Indicador titulo="Resultados encontrados" valor={filtrados.length} descricao="Conforme a pesquisa" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de veículos</CardTitle>
          <CardDescription>Consulte marca, modelo, placa e proprietário.</CardDescription>
          <div className="relative pt-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar veículo..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Marca</TableHead><TableHead>Modelo</TableHead><TableHead>Ano</TableHead><TableHead>Placa</TableHead><TableHead>Cor</TableHead>
                  {isAdmin && <TableHead>Cliente</TableHead>}
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length ? filtrados.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.marca}</TableCell>
                    <TableCell>{item.modelo}</TableCell>
                    <TableCell>{item.ano ?? "-"}</TableCell>
                    <TableCell>{item.placa}</TableCell>
                    <TableCell>{item.cor || "-"}</TableCell>
                    {isAdmin && <TableCell>{nomeCliente(item.clienteId)}</TableCell>}
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="icon" onClick={() => abrirEdicao(item)} aria-label="Editar veículo"><Pencil className="size-4" /></Button>
                        <Button variant="outline" size="icon" onClick={() => excluir(item.id)} aria-label="Excluir veículo"><Trash2 className="size-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={isAdmin ? 7 : 6} className="h-28 text-center text-muted-foreground">
                    {pesquisa ? "Nenhum veículo encontrado." : "Nenhum veículo cadastrado. Clique em Novo veículo para começar."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar veículo" : "Cadastrar veículo"}</DialogTitle>
            <DialogDescription>Informe os dados do veículo.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Aviso>{mensagem}</Aviso></div>
              <div className="grid gap-2"><Label htmlFor="marca">Marca</Label><Input id="marca" placeholder="Honda" value={formulario.marca} onChange={(e) => setFormulario({ ...formulario, marca: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="modelo">Modelo</Label><Input id="modelo" placeholder="Civic" value={formulario.modelo} onChange={(e) => setFormulario({ ...formulario, modelo: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="ano">Ano</Label><Input id="ano" type="number" min="1900" max="2100" placeholder="2020" value={formulario.ano} onChange={(e) => setFormulario({ ...formulario, ano: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="placa">Placa</Label><Input id="placa" placeholder="ABC1D23" value={formulario.placa} onChange={(e) => setFormulario({ ...formulario, placa: maskPlaca(e.target.value) })} /></div>
              <div className="grid gap-2"><Label htmlFor="cor">Cor</Label><Input id="cor" placeholder="Prata" value={formulario.cor} onChange={(e) => setFormulario({ ...formulario, cor: e.target.value })} /></div>
              {isAdmin && (
                <div className="grid gap-2">
                  <Label htmlFor="cliente">Cliente</Label>
                  <select id="cliente" className={selectClass} value={formulario.clienteId} disabled={!!editando} onChange={(e) => setFormulario({ ...formulario, clienteId: e.target.value })}>
                    <option value="">Selecione...</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{editando ? "Salvar alterações" : "Cadastrar veículo"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
