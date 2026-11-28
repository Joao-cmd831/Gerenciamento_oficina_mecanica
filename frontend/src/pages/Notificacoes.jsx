import { useState } from "react";
import { Bell, CheckCheck, Trash2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import api from "@/services/api";
import { useCarregar } from "@/lib/useCarregar";
import { erroMsg, formatarDataHora } from "@/lib/format";
import { Aviso, Cabecalho, Carregando } from "@/components/comum/Comuns";

export default function Notificacoes() {
  const { dados, carregando, erro, recarregar } = useCarregar(async () => (await api.get("/notificacoes")).data, [], 20000);
  const lista = dados || [];
  const [apenasNaoLidas, setApenasNaoLidas] = useState(false);
  const [mensagem, setMensagem] = useState("");

  const exibidas = apenasNaoLidas ? lista.filter((n) => !n.lida) : lista;
  const naoLidas = lista.filter((n) => !n.lida).length;

  async function executar(acao) {
    setMensagem("");
    try {
      await acao();
      await recarregar(true);
    } catch (e) {
      setMensagem(erroMsg(e));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Notificações" subtitulo="Acompanhe avisos de agendamentos, ordens, pagamentos e estoque.">
        <Button variant="outline" onClick={() => setApenasNaoLidas(!apenasNaoLidas)}>{apenasNaoLidas ? "Mostrar todas" : "Somente não lidas"}</Button>
        <Button disabled={!naoLidas} onClick={() => executar(() => api.patch("/notificacoes/lidas"))}><CheckCheck className="mr-2 size-4" />Marcar todas como lidas</Button>
      </Cabecalho>

      <Aviso>{mensagem || erro}</Aviso>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bell className="size-5 text-primary" />Suas notificações {naoLidas > 0 && <Badge>{naoLidas} nova{naoLidas > 1 ? "s" : ""}</Badge>}</CardTitle>
          <CardDescription>As mais recentes aparecem primeiro.</CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? <Carregando /> : exibidas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Bell className="size-8 text-muted-foreground" />
              <p className="font-medium">{apenasNaoLidas ? "Nenhuma notificação não lida." : "Nenhuma notificação."}</p>
            </div>
          ) : (
            <ul className="divide-y">
              {exibidas.map((n) => (
                <li key={n.id} className={`flex items-start gap-3 py-4 ${n.lida ? "opacity-70" : ""}`}>
                  <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${n.lida ? "bg-muted-foreground/40" : "bg-primary shadow-[0_0_8px] shadow-primary"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{n.titulo}</p>
                    <p className="text-sm text-muted-foreground">{n.mensagem}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatarDataHora(n.dataCriacao)}</p>
                  </div>
                  <div className="flex gap-1">
                    {!n.lida && <Button size="icon" variant="outline" aria-label="Marcar como lida" title="Marcar como lida" onClick={() => executar(() => api.patch(`/notificacoes/${n.id}/lida`))}><Check className="size-4" /></Button>}
                    <Button size="icon" variant="outline" aria-label="Excluir notificação" title="Excluir" onClick={() => executar(() => api.delete(`/notificacoes/${n.id}`))}><Trash2 className="size-4" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
