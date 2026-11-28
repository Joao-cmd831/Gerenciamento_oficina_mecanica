export const moeda = (v) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function formatarData(d) {
  if (!d) return "-";
  const s = String(d).slice(0, 10);
  const [a, m, dia] = s.split("-");
  return dia ? `${dia}/${m}/${a}` : s;
}

export function formatarDataHora(d) {
  if (!d) return "-";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export const hora = (h) => (h ? String(h).slice(0, 5) : "-");

const digitos = (v) => String(v || "").replace(/\D/g, "");

export function maskCpf(v) {
  const d = digitos(v).slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function maskTelefone(v) {
  const d = digitos(v).slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  }
  return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export const maskPlaca = (v) =>
  String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);

// Mensagem de erro vinda do backend ({ erro: "..." }).
export function erroMsg(e, padrao = "Não foi possível concluir a operação.") {
  const d = e?.response?.data;
  if (d?.erro) return d.erro;
  if (typeof d === "string" && d) return d;
  if (e?.response?.status === 403) return "Você não tem permissão para esta ação.";
  if (!e?.response) return "Não foi possível conectar ao servidor.";
  return padrao;
}

export const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 [&>option]:bg-card";

export const STATUS_AGENDAMENTO = {
  PENDENTE: { label: "Pendente", variant: "secondary" },
  CONFIRMADO: { label: "Confirmado", variant: "default" },
  CONCLUIDO: { label: "Concluído", variant: "outline" },
  CANCELADO: { label: "Cancelado", variant: "destructive" },
};

export const STATUS_OS = {
  ABERTA: { label: "Aberta", variant: "secondary" },
  EM_ANDAMENTO: { label: "Em andamento", variant: "default" },
  CONCLUIDA: { label: "Concluída", variant: "outline" },
  CANCELADA: { label: "Cancelada", variant: "destructive" },
};

export const FORMA_PAGAMENTO = {
  CARTAO_CREDITO: "Cartão de crédito",
  CARTAO_DEBITO: "Cartão de débito",
  PIX: "Pix",
  BOLETO: "Boleto",
  SALDO_MERCADO_PAGO: "Saldo Mercado Pago",
  OUTRO: "Outro",
};
