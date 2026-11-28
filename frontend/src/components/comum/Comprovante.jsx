import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FORMA_PAGAMENTO, formatarDataHora, moeda } from "@/lib/format";

function Linha({ rotulo, valor }) {
  if (valor === null || valor === undefined || valor === "") return null;
  return (
    <div className="flex justify-between gap-4 border-b py-2 text-sm last:border-0">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="text-right font-medium">{valor}</span>
    </div>
  );
}

// Comprovante de pagamento em janela de diálogo.
export function Comprovante({ pagamento, onClose }) {
  return (
    <Dialog open={!!pagamento} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[460px]">
        {pagamento && (
          <>
            <DialogHeader>
              <DialogTitle>Comprovante de pagamento</DialogTitle>
              <DialogDescription>{pagamento.numeroComprovante}</DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-center">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Valor pago</p>
              <p className="text-3xl font-bold">{moeda(pagamento.valor)}</p>
              <Badge className="mt-2">{pagamento.status === "APROVADO" ? "Aprovado" : pagamento.status}</Badge>
            </div>
            <div>
              <Linha rotulo="Referência" valor={pagamento.referencia} />
              <Linha rotulo="Descrição" valor={pagamento.descricao} />
              <Linha rotulo="Cliente" valor={pagamento.clienteNome} />
              <Linha rotulo="Data" valor={formatarDataHora(pagamento.dataPagamento)} />
              <Linha rotulo="Forma de pagamento" valor={FORMA_PAGAMENTO[pagamento.formaPagamento] || pagamento.formaPagamento} />
              <Linha rotulo="Parcelas" valor={pagamento.parcelas > 1 ? `${pagamento.parcelas}x` : pagamento.parcelas ? "À vista" : null} />
              <Linha rotulo="E-mail do pagador" valor={pagamento.pagadorEmail} />
              <Linha rotulo="ID Mercado Pago" valor={pagamento.mpPaymentId} />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
