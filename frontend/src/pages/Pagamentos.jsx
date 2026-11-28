import { useState } from "react";
import { CreditCard, Receipt, Wallet, CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import api from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCarregar } from "@/lib/useCarregar";
import { FORMA_PAGAMENTO, erroMsg, formatarData, formatarDataHora, moeda } from "@/lib/format";
import { Aviso, Cabecalho, Carregando, Indicador } from "@/components/comum/Comuns";
import { Comprovante } from "@/components/comum/Comprovante";

export default function Pagamentos() {
  const { isAdmin } = useAuth();
  const { dados, carregando, erro, recarregar } = useCarregar(async () => {
    const [pend, hist, res] = await Promise.all([
      api.get("/pagamentos/pendentes"),
      api.get("/pagamentos"),
      isAdmin ? api.get("/pagamentos/resumo") : Promise.resolve({ data: null }),
    ]);
    return { pendentes: pend.data, historico: hist.data, resumo: res.data };
  }, { pendentes: [], historico: [], resumo: null });

  const pendentes = dados?.pendentes || [];
  const historico = dados?.historico || [];
  const resumo = dados?.resumo;

  const [aba, setAba] = useState(isAdmin ? "historico" : "pagar");
  const [ocupado, setOcupado] = useState(null);
  const [mensagem, setMensagem] = useState("");
  const [comprovante, setComprovante] = useState(null);

  const totalPendente = pendentes.reduce((t, p) => t + Number(p.valor), 0);
  const totalPago = historico.reduce((t, p) => t + Number(p.valor), 0);

  async function pagar(p) {
    setMensagem("");
    setOcupado(p.referencia);
    try {
      const r = await api.post("/pagamentos/checkout", { tipo: p.tipo, referenciaId: p.referenciaId });
      window.location.href = r.data.checkoutUrl;
    } catch (e) {
      setMensagem(erroMsg(e, "Não foi possível iniciar o pagamento."));
      setOcupado(null);
    }
  }

  async function abrirComprovante(p) {
    try {
      const r = await api.get(`/pagamentos/${p.id}/comprovante`);
      setComprovante(r.data);
    } catch {
      setComprovante(p);
    }
  }

  const abas = isAdmin ? [["historico", "Pagamentos recebidos"], ["pagar", "A receber"]] : [["pagar", "A pagar"], ["historico", "Histórico"]];

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho titulo="Pagamentos" subtitulo={isAdmin ? "Acompanhe os pagamentos recebidos e seus comprovantes." : "Pague seus serviços com segurança pelo Mercado Pago."} />

      <Aviso>{mensagem || erro}</Aviso>

      <div className="grid gap-4 sm:grid-cols-3">
        {isAdmin ? (
          <>
            <Indicador titulo="Pagamentos recebidos" valor={resumo?.quantidade ?? historico.length} descricao="Confirmados" icone={CheckCircle2} />
            <Indicador titulo="Total recebido" valor={moeda(resumo?.totalRecebido ?? totalPago)} descricao="Soma dos comprovantes" icone={Wallet} destaque />
            <Indicador titulo="A receber" valor={moeda(totalPendente)} descricao={`${pendentes.length} pendência(s)`} icone={CreditCard} />
          </>
        ) : (
          <>
            <Indicador titulo="A pagar" valor={moeda(totalPendente)} descricao={`${pendentes.length} pendência(s)`} icone={CreditCard} destaque={totalPendente > 0} />
            <Indicador titulo="Total pago" valor={moeda(totalPago)} descricao={`${historico.length} pagamento(s)`} icone={Wallet} />
            <Indicador titulo="Pagamento seguro" valor="Mercado Pago" descricao="Cartão, Pix e boleto" icone={ShieldCheck} />
          </>
        )}
      </div>

      <div className="flex gap-1 rounded-lg bg-muted p-1 sm:w-fit">
        {abas.map(([chave, titulo]) => (
          <button key={chave} type="button" onClick={() => setAba(chave)} className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${aba === chave ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}>{titulo}</button>
        ))}
      </div>

      <Card>
        {aba === "pagar" ? (
          <>
            <CardHeader><CardTitle>{isAdmin ? "Pendências dos clientes" : "Pagamentos pendentes"}</CardTitle><CardDescription>{isAdmin ? "Valores ainda não pagos." : "Escolha um item e finalize no Mercado Pago."}</CardDescription></CardHeader>
            <CardContent>
              {carregando ? <Carregando /> : pendentes.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Você não tem pagamentos pendentes.</p>
              ) : (
                <ul className="divide-y">
                  {pendentes.map((p) => (
                    <li key={p.referencia} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"><CreditCard className="size-5" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{p.referencia}{isAdmin && p.clienteNome ? ` · ${p.clienteNome}` : ""}</p>
                        <p className="text-sm text-muted-foreground">{p.descricao}{p.data ? ` · ${formatarData(p.data)}` : ""}</p>
                      </div>
                      <strong className="text-lg">{moeda(p.valor)}</strong>
                      {!isAdmin && <Button disabled={ocupado === p.referencia} onClick={() => pagar(p)}>{ocupado === p.referencia ? "Redirecionando..." : "Pagar com Mercado Pago"}</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader><CardTitle>{isAdmin ? "Pagamentos recebidos" : "Histórico de pagamentos"}</CardTitle><CardDescription>Cada pagamento aprovado gera um comprovante registrado.</CardDescription></CardHeader>
            <CardContent>
              {carregando ? <Carregando /> : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Comprovante</TableHead>{isAdmin && <TableHead>Cliente</TableHead>}<TableHead>Referência</TableHead><TableHead>Data</TableHead>
                      <TableHead>Forma</TableHead><TableHead>Valor</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historico.length ? historico.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.numeroComprovante}</TableCell>
                        {isAdmin && <TableCell>{p.clienteNome}</TableCell>}
                        <TableCell>{p.referencia}</TableCell>
                        <TableCell>{formatarDataHora(p.dataPagamento)}</TableCell>
                        <TableCell>{FORMA_PAGAMENTO[p.formaPagamento] || p.formaPagamento}</TableCell>
                        <TableCell>{moeda(p.valor)}</TableCell>
                        <TableCell><Badge>{p.status === "APROVADO" ? "Aprovado" : p.status}</Badge></TableCell>
                        <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => abrirComprovante(p)}><Receipt className="mr-1 size-4" />Comprovante</Button></TableCell>
                      </TableRow>
                    )) : (
                      <TableRow><TableCell colSpan={isAdmin ? 8 : 7} className="h-28 text-center text-muted-foreground">Nenhum pagamento registrado ainda.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              )}
            </CardContent>
          </>
        )}
      </Card>

      <Comprovante pagamento={comprovante} onClose={() => setComprovante(null)} />
    </div>
  );
}
