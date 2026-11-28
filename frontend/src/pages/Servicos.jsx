import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Wrench, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, moeda } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { nome: "", descricao: "", preco: "" };

export default function Servicos() {
  const { isAdmin } = useAuth();
  const { dados, carregando, erro, recarregar } = useCarregar(async () => (await api.get("/servicos")).data, []);
  const todos = dados || [];
  const servicos = isAdmin ? todos : todos.filter((s) => s.ativo);

  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mensagem, setMensagem] = useState("");
  const [salvando, setSalvando] = useState(false);

  const filtrados = useMemo(() => {
    const termo = pesquisa.toLowerCase();
    return servicos.filter((item) => [item.nome, item.descricao].some((valor) => String(valor ?? "").toLowerCase().includes(termo)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, pesquisa, isAdmin]);

  const precoMedio = servicos.length ? servicos.reduce((total, item) => total + Number(item.preco), 0) / servicos.length : 0;

  function abrirCadastro() {
    setEditando(null);
    setFormulario(formularioInicial);
    setMensagem("");
    setAberto(true);
  }

  function abrirEdicao(item) {
    setEditando(item);
    setFormulario({ nome: item.nome, descricao: item.descricao || "", preco: String(item.preco) });
    setMensagem("");
    setAberto(true);
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    const preco = Number(formulario.preco);
    if (!formulario.nome.trim() || !Number.isFinite(preco) || preco <= 0) {
      return setMensagem("Informe o nome e um preço maior que zero.");
    }
    const corpo = { nome: formulario.nome.trim(), descricao: formulario.descricao.trim(), preco };
    setSalvando(true);
    try {
      if (editando) await api.put(`/servicos/${editando.id}`, { ...corpo, ativo: editando.ativo });
      else await api.post("/servicos", corpo);
      setAberto(false);
      setEditando(null);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  async function alternarStatus(item) {
    try {
      await api.patch(`/servicos/${item.id}/status`, { ativo: !item.ativo });
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    }
  }

  async function excluir(id) {
    if (!window.confirm("Deseja excluir este serviço?")) return;
    try {
      await api.delete(`/servicos/${id}`);
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível excluir o serviço (ele pode estar em uso)."));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Serviços" subtitulo={isAdmin ? "Gerencie os serviços oferecidos pela oficina." : "Conheça os serviços oferecidos pela oficina."}>
        {isAdmin && <Button onClick={abrirCadastro}><Plus className="mr-2 size-4" />Novo serviço</Button>}
      </Cabecalho>

      {!aberto && <Aviso>{mensagem || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Indicador titulo="Total de serviços" valor={servicos.length} descricao={isAdmin ? "Serviços cadastrados" : "Serviços disponíveis"} icone={Wrench} />
        <Indicador titulo="Preço médio" valor={moeda(precoMedio)} descricao="Média dos valores" icone={DollarSign} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de serviços</CardTitle>
          <CardDescription>Consulte descrição e valor de cada serviço.</CardDescription>
          <div className="relative pt-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar serviço..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Serviço</TableHead><TableHead>Descrição</TableHead><TableHead>Preço</TableHead>
                  {isAdmin && <TableHead>Status</TableHead>}
                  {isAdmin && <TableHead className="text-right">Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length ? filtrados.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.nome}</TableCell>
                    <TableCell className="max-w-xs truncate">{item.descricao}</TableCell>
                    <TableCell>{moeda(item.preco)}</TableCell>
                    {isAdmin && (
                      <TableCell>
                        <button type="button" onClick={() => alternarStatus(item)} title="Clique para alterar">
                          <Badge variant={item.ativo ? "default" : "secondary"}>{item.ativo ? "Ativo" : "Inativo"}</Badge>
                        </button>
                      </TableCell>
                    )}
                    {isAdmin && (
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="icon" onClick={() => abrirEdicao(item)} aria-label="Editar serviço"><Pencil className="size-4" /></Button>
                          <Button variant="outline" size="icon" onClick={() => excluir(item.id)} aria-label="Excluir serviço"><Trash2 className="size-4" /></Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={isAdmin ? 5 : 3} className="h-28 text-center text-muted-foreground">
                    {pesquisa ? "Nenhum serviço encontrado." : "Nenhum serviço cadastrado."}
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar serviço" : "Cadastrar serviço"}</DialogTitle>
            <DialogDescription>Informe os dados do serviço.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4">
              <Aviso>{mensagem}</Aviso>
              <div className="grid gap-2"><Label htmlFor="nome">Nome</Label><Input id="nome" placeholder="Troca de óleo" value={formulario.nome} onChange={(e) => setFormulario({ ...formulario, nome: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="descricao">Descrição</Label><Input id="descricao" placeholder="Descreva o serviço" value={formulario.descricao} onChange={(e) => setFormulario({ ...formulario, descricao: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="preco">Preço (R$)</Label><Input id="preco" type="number" min="0.01" step="0.01" placeholder="0,00" value={formulario.preco} onChange={(e) => setFormulario({ ...formulario, preco: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{editando ? "Salvar alterações" : "Cadastrar serviço"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
