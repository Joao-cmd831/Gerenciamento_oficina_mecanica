import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, formatarDataHora } from "@/lib/format";
import { Aviso, Cabecalho } from "@/components/comum/Comuns";

// Conversa (lista de mensagens + campo de envio) de um cliente.
function Conversa({ clienteId, admin }) {
  const [mensagens, setMensagens] = useState([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const ultimo = useRef(0);
  const fim = useRef(null);

  const buscar = useCallback(async (inicial) => {
    try {
      const params = {};
      if (admin) params.clienteId = clienteId;
      if (!inicial && ultimo.current) params.apos = ultimo.current;
      const r = await api.get("/chat/mensagens", { params });
      if (inicial) {
        setMensagens(r.data);
      } else if (r.data.length) {
        setMensagens((m) => [...m, ...r.data.filter((n) => !m.some((x) => x.id === n.id))]);
      }
      const todas = r.data;
      if (todas.length) ultimo.current = Math.max(ultimo.current, ...todas.map((m) => m.id));
      setErro("");
    } catch (e) {
      setErro(erroMsg(e, "Não foi possível carregar as mensagens."));
    }
  }, [admin, clienteId]);

  useEffect(() => {
    ultimo.current = 0;
    setMensagens([]);
    buscar(true);
    const t = setInterval(() => buscar(false), 4000);
    return () => clearInterval(t);
  }, [buscar]);

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens.length]);

  async function enviar(event) {
    event.preventDefault();
    const mensagem = texto.trim();
    if (!mensagem) return;
    setEnviando(true);
    try {
      const corpo = admin ? { clienteId, mensagem } : { mensagem };
      const r = await api.post("/chat/mensagens", corpo);
      setMensagens((m) => (m.some((x) => x.id === r.data.id) ? m : [...m, r.data]));
      ultimo.current = Math.max(ultimo.current, r.data.id);
      setTexto("");
      setErro("");
    } catch (e) {
      setErro(erroMsg(e, "Não foi possível enviar a mensagem."));
    } finally {
      setEnviando(false);
    }
  }

  const souEu = (m) => (admin ? m.remetente === "ADMINISTRADOR" : m.remetente === "CLIENTE");

  return (
    <div className="flex h-[480px] flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {mensagens.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Envie a primeira!</p>}
        {mensagens.map((m) => (
          <div key={m.id} className={`flex ${souEu(m) ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${souEu(m) ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted"}`}>
              <p className="whitespace-pre-wrap break-words">{m.mensagem}</p>
              <p className={`mt-1 text-[10px] ${souEu(m) ? "text-primary-foreground/70" : "text-muted-foreground"}`}>{formatarDataHora(m.dataEnvio)}</p>
            </div>
          </div>
        ))}
        <div ref={fim} />
      </div>
      <div className="border-t p-3">
        <Aviso>{erro}</Aviso>
        <form onSubmit={enviar} className="mt-2 flex gap-2">
          <Input placeholder="Digite sua mensagem..." maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <Button type="submit" disabled={enviando || !texto.trim()}><Send className="mr-1 size-4" />Enviar</Button>
        </form>
      </div>
    </div>
  );
}

export default function Suporte() {
  const { isAdmin } = useAuth();
  const { dados, erro } = useCarregar(async () => (isAdmin ? (await api.get("/chat/conversas")).data : []), [], 5000);
  const conversas = dados || [];
  const [selecionado, setSelecionado] = useState(null);
  const [busca, setBusca] = useState("");

  const exibidas = conversas.filter((c) => c.clienteNome.toLowerCase().includes(busca.toLowerCase()));
  const atual = conversas.find((c) => c.clienteId === selecionado);

  if (!isAdmin) {
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho titulo="Suporte" subtitulo="Fale diretamente com a oficina." />
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><MessageCircle className="size-5 text-primary" />Chat com a oficina</CardTitle></CardHeader>
          <CardContent className="p-0"><Conversa admin={false} /></CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Suporte" subtitulo="Converse com os clientes da oficina." />
      <Aviso>{erro}</Aviso>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Conversas</CardTitle>
            <div className="relative pt-2">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar cliente..." value={busca} onChange={(e) => setBusca(e.target.value)} className="pl-9" />
            </div>
          </CardHeader>
          <CardContent className="max-h-[420px] overflow-y-auto p-2">
            {exibidas.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma conversa.</p>}
            {exibidas.map((c) => (
              <button key={c.clienteId} type="button" onClick={() => setSelecionado(c.clienteId)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-muted ${selecionado === c.clienteId ? "bg-accent" : ""}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{c.clienteNome}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.ultimaMensagem || "Sem mensagens"}</p>
                </div>
                {c.naoLidas > 0 && <Badge>{c.naoLidas}</Badge>}
              </button>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{atual ? atual.clienteNome : "Selecione uma conversa"}</CardTitle></CardHeader>
          <CardContent className="p-0">
            {selecionado ? <Conversa key={selecionado} admin clienteId={selecionado} /> : <p className="py-24 text-center text-sm text-muted-foreground">Escolha um cliente à esquerda para ver as mensagens.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
