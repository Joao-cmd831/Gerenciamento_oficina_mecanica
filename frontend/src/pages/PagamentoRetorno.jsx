import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Clock, XCircle, Loader2, Receipt } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import api from "@/services/api";
import { erroMsg, moeda } from "@/lib/format";
import { Comprovante } from "@/components/comum/Comprovante";
import { Button } from "@/components/ui/button";

export default function PagamentoRetorno() {
  const [params] = useSearchParams();
  const [estado, setEstado] = useState({ carregando: true });
  const [comprovante, setComprovante] = useState(null);
  const executou = useRef(false);

  useEffect(() => {
    if (executou.current) return;
    executou.current = true;

    const referencia = params.get("external_reference");
    const paymentId = params.get("payment_id") || params.get("collection_id");

    if (!referencia && !paymentId) {
      setEstado({ carregando: false, status: "NENHUM", mensagem: "Nenhum pagamento foi informado." });
      return;
    }

    api
      .post("/pagamentos/sincronizar", { referencia, paymentId })
      .then((r) => setEstado({ carregando: false, ...r.data }))
      .catch((e) => setEstado({ carregando: false, status: "ERRO", mensagem: erroMsg(e, "Não foi possível confirmar o pagamento.") }));
  }, [params]);

  const { carregando, status, mensagem, pagamento } = estado;
  const ok = status === "APROVADO";
  const pendente = status === "PENDENTE";

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 pt-6">
      <Card className="border-primary/20">
        <CardHeader className="items-center text-center">
          <div className={`flex size-16 items-center justify-center rounded-full ${ok ? "bg-emerald-500/15 text-emerald-400" : pendente ? "bg-primary/15 text-primary" : carregando ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive"}`}>
            {carregando ? <Loader2 className="size-8 animate-spin" /> : ok ? <CheckCircle2 className="size-8" /> : pendente ? <Clock className="size-8" /> : <XCircle className="size-8" />}
          </div>
          <CardTitle className="text-2xl">
            {carregando ? "Confirmando pagamento..." : ok ? "Pagamento aprovado!" : pendente ? "Pagamento em análise" : "Pagamento não concluído"}
          </CardTitle>
          <CardDescription>{carregando ? "Consultando o Mercado Pago." : mensagem}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {pagamento && (
            <div className="w-full rounded-lg border bg-muted/40 p-4 text-center">
              <p className="text-xs text-muted-foreground">{pagamento.numeroComprovante}</p>
              <p className="text-2xl font-bold">{moeda(pagamento.valor)}</p>
              <p className="text-sm text-muted-foreground">{pagamento.descricao}</p>
              <Button size="sm" variant="outline" className="mt-3" onClick={() => setComprovante(pagamento)}><Receipt className="mr-1 size-4" />Ver comprovante</Button>
            </div>
          )}
          {!carregando && <Link to="/pagamentos" className={buttonVariants()}>Voltar para pagamentos</Link>}
        </CardContent>
      </Card>
      <Comprovante pagamento={comprovante} onClose={() => setComprovante(null)} />
    </div>
  );
}
