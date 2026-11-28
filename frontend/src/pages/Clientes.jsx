import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/services/api";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, maskCpf, maskTelefone } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";

const formularioInicial = { nome: "", cpf: "", telefone: "", endereco: "", email: "", senha: "" };

export default function Clientes() {
  const { dados, carregando, erro, recarregar } = useCarregar(async () => (await api.get("/clientes")).data, []);
  const clientes = dados || [];
  const [pesquisa, setPesquisa] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mensagem, setMensagem] = useState("");
  const [salvando, setSalvando] = useState(false);

  const filtrados = useMemo(() => {
    const termo = pesquisa.toLowerCase();
    return clientes.filter((cliente) =>
      [cliente.nome, cliente.cpf, cliente.telefone, cliente.endereco].some((valor) => String(valor ?? "").toLowerCase().includes(termo))
    );
  }, [clientes, pesquisa]);

  function abrirCadastro() {
    setEditando(null);
    setFormulario(formularioInicial);
    setMensagem("");
    setAberto(true);
  }

  function abrirEdicao(cliente) {
    setEditando(cliente);
    setFormulario({ ...formularioInicial, nome: cliente.nome, cpf: cliente.cpf, telefone: cliente.telefone || "", endereco: cliente.endereco || "" });
    setMensagem("");
    setAberto(true);
  }

  async function salvar(event) {
    event.preventDefault();
    setMensagem("");
    const nome = formulario.nome.trim();
    const cpf = formulario.cpf.trim();
    if (!nome || !cpf) return setMensagem("Informe nome e CPF.");
    if (!editando && (!formulario.email.trim() || formulario.senha.length < 8)) {
      return setMensagem("Informe o e-mail e uma senha de pelo menos 8 caracteres para o acesso do cliente.");
    }

    setSalvando(true);
    try {
      const corpo = { nome, cpf, telefone: formulario.telefone.trim(), endereco: formulario.endereco.trim() };
      if (editando) {
        await api.put(`/clientes/${editando.id}`, corpo);
      } else {
        // cria a conta de acesso e depois o cadastro do cliente
        const usuario = await api.post("/usuarios", { nome, email: formulario.email.trim(), senha: formulario.senha, tipo: "CLIENTE" });
        try {
          await api.post("/clientes", { ...corpo, usuarioId: usuario.data.id });
        } catch (e) {
          await api.delete(`/usuarios/${usuario.data.id}`).catch(() => {});
          throw e;
        }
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

  async function excluir(cliente) {
    if (!window.confirm("Deseja excluir este cliente?")) return;
    try {
      await api.delete(`/clientes/${cliente.id}`);
      // remove também o acesso (login) do cliente
      if (cliente.usuarioId) await api.delete(`/usuarios/${cliente.usuarioId}`).catch(() => {});
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível excluir o cliente."));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Clientes" subtitulo="Gerencie os clientes cadastrados na oficina.">
        <Button onClick={abrirCadastro}><Plus className="mr-2 size-4" />Novo cliente</Button>
      </Cabecalho>

      {!aberto && <Aviso>{mensagem || erro}</Aviso>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Indicador titulo="Total de clientes" valor={clientes.length} descricao="Clientes cadastrados" icone={Users} />
        <Indicador titulo="Resultados encontrados" valor={filtrados.length} descricao="Conforme a pesquisa" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lista de clientes</CardTitle>
          <CardDescription>Consulte e gerencie os clientes da oficina.</CardDescription>
          <div className="relative pt-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Pesquisar cliente..." value={pesquisa} onChange={(e) => setPesquisa(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CPF</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Endereço</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length ? filtrados.map((cliente) => (
                  <TableRow key={cliente.id}>
                    <TableCell className="font-medium">{cliente.nome}</TableCell>
                    <TableCell>{cliente.cpf}</TableCell>
                    <TableCell>{cliente.telefone}</TableCell>
                    <TableCell>{cliente.endereco}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="icon" onClick={() => abrirEdicao(cliente)} aria-label="Editar cliente"><Pencil className="size-4" /></Button>
                        <Button variant="outline" size="icon" onClick={() => excluir(cliente)} aria-label="Excluir cliente"><Trash2 className="size-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={5} className="h-28 text-center text-muted-foreground">
                    {pesquisa ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado. Clique em Novo cliente para começar."}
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
            <DialogTitle>{editando ? "Editar cliente" : "Cadastrar cliente"}</DialogTitle>
            <DialogDescription>Informe os dados do cliente.</DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar}>
            <div className="grid gap-4 py-4">
              <Aviso>{mensagem}</Aviso>
              <div className="grid gap-2"><Label htmlFor="nome">Nome completo</Label><Input id="nome" placeholder="Nome do cliente" value={formulario.nome} onChange={(e) => setFormulario({ ...formulario, nome: e.target.value })} /></div>
              <div className="grid gap-2"><Label htmlFor="cpf">CPF</Label><Input id="cpf" placeholder="000.000.000-00" value={formulario.cpf} onChange={(e) => setFormulario({ ...formulario, cpf: maskCpf(e.target.value) })} /></div>
              <div className="grid gap-2"><Label htmlFor="telefone">Telefone</Label><Input id="telefone" placeholder="(00) 00000-0000" value={formulario.telefone} onChange={(e) => setFormulario({ ...formulario, telefone: maskTelefone(e.target.value) })} /></div>
              <div className="grid gap-2"><Label htmlFor="endereco">Endereço</Label><Input id="endereco" placeholder="Rua, número, bairro" value={formulario.endereco} onChange={(e) => setFormulario({ ...formulario, endereco: e.target.value })} /></div>
              {!editando && (
                <>
                  <div className="grid gap-2"><Label htmlFor="email">E-mail de acesso</Label><Input id="email" type="email" placeholder="cliente@email.com" value={formulario.email} onChange={(e) => setFormulario({ ...formulario, email: e.target.value })} /></div>
                  <div className="grid gap-2"><Label htmlFor="senha">Senha de acesso</Label><Input id="senha" type="password" placeholder="Mínimo de 8 caracteres" value={formulario.senha} onChange={(e) => setFormulario({ ...formulario, senha: e.target.value })} /></div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
              <Button type="submit" disabled={salvando}>{editando ? "Salvar alterações" : "Cadastrar cliente"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
