import { useState } from "react";
import { Package, Plus, Search, Pencil, Trash2, AlertTriangle, Boxes } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import api from "@/services/api";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, moeda } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { nome: "", descricao: "", preco: "", quantidadeEstoque: "" };

export default function Estoque() {
  const { dados, carregando, erro, recarregar } = useCarregar(async () => (await api.get("/pecas")).data, []);
  const produtos = dados || [];
  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mensagem, setMensagem] = useState("");
  const [salvando, setSalvando] = useState(false);

  const filtrados = produtos.filter((p) => `${p.nome} ${p.descricao ?? ""}`.toLowerCase().includes(pesquisa.toLowerCase()));
  const totalUnidades = produtos.reduce((t, p) => t + Number(p.quantidadeEstoque), 0);
  const estoqueBaixo = produtos.filter((p) => p.estoqueBaixo).length;

  function abrirCadastro() {
    setEditando(null);
    setFormulario(formularioInicial);
    setMensagem("");
    setAberto(true);
  }

  function editar(p) {
    setEditando(p);
    setFormulario({ nome: p.nome, descricao: p.descricao || "", preco: String(p.preco), quantidadeEstoque: String(p.quantidadeEstoque) });
    setMensagem("");
    setAberto(true);
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    const preco = Number(formulario.preco);
    const qtd = Number(formulario.quantidadeEstoque);
    if (!formulario.nome.trim()) return setMensagem("Informe o nome da peça.");
    if (!Number.isFinite(preco) || preco <= 0) return setMensagem("Informe um preço maior que zero.");
    if (!Number.isInteger(qtd) || qtd < 0) return setMensagem("A quantidade deve ser um número inteiro maior ou igual a zero.");
    const corpo = { nome: formulario.nome.trim(), descricao: formulario.descricao.trim(), preco, quantidadeEstoque: qtd };
    setSalvando(true);
    try {
      if (editando) await api.put(`/pecas/${editando.id}`, corpo);
      else await api.post("/pecas", corpo);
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
    if (!window.confirm("Deseja excluir esta peça?")) return;
    try {
      await api.delete(`/pecas/${id}`);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível excluir a peça (ela pode estar em uso)."));
    }
  }

  return (
    <div className="space-y-6">
      <Cabecalho titulo="Estoque" subtitulo="Gerencie peças e quantidades disponíveis.">
        <Button onClick={abrirCadastro}><Plus className="mr-2 h-4 w-4" />Nova peça</Button>
      </Cabecalho>

      {!aberto && <Aviso>{mensagem || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Indicador titulo="Peças cadastradas" valor={produtos.length} descricao="Tipos de peças no estoque" icone={Package} />
        <Indicador titulo="Unidades disponíveis" valor={totalUnidades} descricao="Quantidade total de unidades" icone={Boxes} />
        <Indicador titulo="Estoque baixo" valor={estoqueBaixo} descricao="Peças no limite ou abaixo do mínimo" icone={AlertTriangle} destaque={estoqueBaixo > 0} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Peças</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Consulte e gerencie as peças cadastradas.</p>
            </div>
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Pesquisar peça..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Peça</TableHead><TableHead>Descrição</TableHead><TableHead>Preço</TableHead><TableHead>Quantidade</TableHead><TableHead>Situação</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <Package className="h-8 w-8 text-muted-foreground" />
                        <p className="font-medium">{pesquisa ? "Nenhuma peça encontrada." : "Nenhuma peça cadastrada."}</p>
                        <p className="text-sm text-muted-foreground">{pesquisa ? "Tente pesquisar por outro termo." : "Clique em Nova peça para começar."}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filtrados.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.nome}</TableCell>
                    <TableCell className="max-w-[240px] truncate">{p.descricao}</TableCell>
                    <TableCell>{moeda(p.preco)}</TableCell>
                    <TableCell>{p.quantidadeEstoque}</TableCell>
                    <TableCell><Badge variant={p.estoqueBaixo ? "destructive" : "default"}>{p.estoqueBaixo ? "Estoque baixo" : "Normal"}</Badge></TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="icon" onClick={() => editar(p)} aria-label="Editar peça"><Pencil className="h-4 w-4" /></Button>
                        <Button variant="outline" size="icon" onClick={() => excluir(p.id)} aria-label="Excluir peça"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar peça" : "Cadastrar peça"}</DialogTitle>
            <DialogDescription>Informe os dados da peça.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4">
              <Aviso>{mensagem}</Aviso>
              <div className="grid gap-2"><Label htmlFor="nome">Nome</Label><Input id="nome" placeholder="Filtro de óleo" value={formulario.nome} onChange={(e) => setFormulario({ ...formulario, nome: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="descricao">Descrição</Label><Input id="descricao" placeholder="Detalhes da peça" value={formulario.descricao} onChange={(e) => setFormulario({ ...formulario, descricao: e.target.value })} /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2"><Label htmlFor="preco">Preço (R$)</Label><Input id="preco" type="number" min="0.01" step="0.01" value={formulario.preco} onChange={(e) => setFormulario({ ...formulario, preco: e.target.value })} /></div>
                <div className="grid gap-2"><Label htmlFor="qtd">Quantidade em estoque</Label><Input id="qtd" type="number" min="0" step="1" value={formulario.quantidadeEstoque} onChange={(e) => setFormulario({ ...formulario, quantidadeEstoque: e.target.value })} /></div>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{editando ? "Salvar alterações" : "Cadastrar peça"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
