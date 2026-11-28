package com.web.oficina.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.web.oficina.Integracao.Mapas;
import com.web.oficina.Integracao.MercadoPagoClient;
import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Pagamento;
import com.web.oficina.Model.Requisicoes.CheckoutReq;
import com.web.oficina.Model.Requisicoes.SincronizarReq;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.AgendamentoRepository;
import com.web.oficina.Repository.OrdemServicoRepository;
import com.web.oficina.Repository.PagamentoRepository;

/* Pagamento pelo Mercado Pago (Checkout Pro).
   O pagamento só é gravado depois que o Mercado Pago confirma a aprovação (consulta à API deles).
   Ao gravar, o administrador recebe o comprovante (registro + notificação) e o cliente também é avisado.
 */
@Service
public class PagamentoService {

    private static final Logger log = LoggerFactory.getLogger(PagamentoService.class);
    private static final Pattern REFERENCIA = Pattern.compile("^(AG|OS)-(\\d+)$");

    private final PagamentoRepository pagamentoRepository;
    private final AgendamentoRepository agendamentoRepository;
    private final OrdemServicoRepository ordemRepository;
    private final MercadoPagoClient mercadoPago;
    private final NotificacaoService notificacaoService;
    private final ValoresService valores;
    private final AcessoService acesso;
    private final TransactionTemplate tx;
    private final String frontendUrl;
    private final String backendUrl;

    /* Serializa o registro de pagamentos (webhook e retorno do cliente podem chegar ao mesmo tempo) */
    private final Object trava = new Object();

    public PagamentoService(PagamentoRepository pagamentoRepository, AgendamentoRepository agendamentoRepository,
                            OrdemServicoRepository ordemRepository, MercadoPagoClient mercadoPago,
                            NotificacaoService notificacaoService, ValoresService valores, AcessoService acesso,
                            PlatformTransactionManager transactionManager,
                            @Value("${pida.frontend-url:http://localhost:5173}") String frontendUrl,
                            @Value("${pida.backend-url:}") String backendUrl) {
        this.pagamentoRepository = pagamentoRepository;
        this.agendamentoRepository = agendamentoRepository;
        this.ordemRepository = ordemRepository;
        this.mercadoPago = mercadoPago;
        this.notificacaoService = notificacaoService;
        this.valores = valores;
        this.acesso = acesso;
        this.tx = new TransactionTemplate(transactionManager);
        this.frontendUrl = semBarraFinal(frontendUrl);
        this.backendUrl = semBarraFinal(backendUrl);
    }

    private record Cobranca(String referencia, String titulo, String descricao, BigDecimal valor) {
    }

    // itens a pagar

    /** Itens com valor ainda devido (do cliente logado; o administrador vê os de todos). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> pendentes(Usuario usuario) {
        boolean admin = acesso.admin(usuario);
        Long clienteId = admin ? null : acesso.clienteId(usuario);
        List<Map<String, Object>> lista = new ArrayList<>();

        List<Agendamento> agendamentos = admin
                ? agendamentoRepository.findAllByOrderByDataAgendamentoDescHorarioDesc()
                : agendamentoRepository.findByCliente_IdOrderByDataAgendamentoDescHorarioDesc(clienteId);
        for (Agendamento a : agendamentos) {
            if ("CANCELADO".equals(a.getStatus()) || valores.ordemAtiva(a.getId()).isPresent()) {
                continue; // quando existe OS, o pagamento é feito por ela
            }
            BigDecimal saldo = valores.totalAgendamento(a).subtract(valores.pagoAgendamento(a));
            if (saldo.signum() > 0) {
                lista.add(pendente("AGENDAMENTO", a.getId(), "AG-" + a.getId(),
                        "Agendamento #" + a.getId() + " - " + valores.servicosTexto(a), saldo,
                        a.getDataAgendamento().toString(), a.getCliente().getNome()));
            }
        }
        List<OrdemServico> ordens = admin
                ? ordemRepository.findAllByOrderByIdDesc()
                : ordemRepository.findByCliente_IdOrderByIdDesc(clienteId);
        for (OrdemServico o : ordens) {
            if ("CANCELADA".equals(o.getStatus())) {
                continue;
            }
            BigDecimal saldo = o.getValorTotal().subtract(valores.pagoOrdem(o));
            if (saldo.signum() > 0) {
                lista.add(pendente("ORDEM_SERVICO", o.getId(), "OS-" + o.getId(),
                        "Ordem " + OrdemServicoService.numero(o) + " - " + Textos.veiculo(o.getVeiculo()), saldo,
                        o.getDataAbertura().toLocalDate().toString(), o.getCliente().getNome()));
            }
        }
        return lista;
    }

    private Map<String, Object> pendente(String tipo, Long id, String referencia, String descricao,
                                         BigDecimal saldo, String data, String clienteNome) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("tipo", tipo);
        m.put("referenciaId", id);
        m.put("referencia", referencia);
        m.put("descricao", descricao);
        m.put("valor", Textos.dinheiro(saldo));
        m.put("data", data);
        m.put("clienteNome", clienteNome);
        return m;
    }

    // -- checkout 

    /** Cria a preferência no Mercado Pago e devolve a URL da tela de pagamento. */
    public Map<String, Object> checkout(CheckoutReq req, Usuario usuario) {
        if (req == null || req.referenciaId() == null) {
            throw new IllegalArgumentException("Informe o item que será pago");
        }
        Cobranca c = tx.execute(status -> montarCobranca(req.tipo(), req.referenciaId(), usuario));

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", c.referencia());
        item.put("title", c.titulo());
        item.put("description", c.descricao());
        item.put("quantity", 1);
        item.put("currency_id", "BRL");
        item.put("unit_price", c.valor());

        String retorno = frontendUrl + "/pagamentos/retorno";
        Map<String, Object> corpo = new LinkedHashMap<>();
        corpo.put("items", List.of(item));
        corpo.put("external_reference", c.referencia());
        corpo.put("back_urls", Map.of("success", retorno, "pending", retorno, "failure", retorno));
        if (frontendUrl.startsWith("https://")) {
            corpo.put("auto_return", "approved");
        }
        if (backendUrl.startsWith("https://")) {
            corpo.put("notification_url", backendUrl + "/pagamentos/webhook");
        }
        corpo.put("statement_descriptor", "OFICINA WEB");

        Map<String, Object> resposta = mercadoPago.criarPreferencia(corpo);
        String url = mercadoPago.usarSandbox()
                ? Mapas.texto(resposta, "sandbox_init_point")
                : Mapas.texto(resposta, "init_point");
        if (url == null || url.isBlank()) {
            throw new ServicoExternoException("O Mercado Pago não retornou a tela de pagamento. Tente novamente.");
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("preferenceId", Mapas.texto(resposta, "id"));
        r.put("checkoutUrl", url);
        r.put("valor", c.valor());
        r.put("descricao", c.titulo());
        return r;
    }

    private Cobranca montarCobranca(String tipo, Long id, Usuario usuario) {
        String t = tipo == null ? "" : tipo.trim().toUpperCase();
        Long clienteId = acesso.clienteId(usuario);
        if ("AGENDAMENTO".equals(t)) {
            Agendamento a = agendamentoRepository.findById(id)
                    .orElseThrow(() -> new NaoEncontradoException("Agendamento não encontrado"));
            if (!a.getCliente().getId().equals(clienteId)) {
                throw new AcessoNegadoException("Este agendamento não pertence ao seu cadastro");
            }
            if ("CANCELADO".equals(a.getStatus())) {
                throw new ConflitoException("Este agendamento foi cancelado e não pode ser pago");
            }
            Optional<OrdemServico> ordem = valores.ordemAtiva(id);
            if (ordem.isPresent()) {
                throw new ConflitoException("Este agendamento já possui a ordem " + OrdemServicoService.numero(ordem.get())
                        + ". O pagamento deve ser feito por ela");
            }
            BigDecimal saldo = valores.totalAgendamento(a).subtract(valores.pagoAgendamento(a));
            exigirSaldo(saldo);
            return new Cobranca("AG-" + a.getId(), "Oficina Web - Agendamento #" + a.getId(),
                    valores.servicosTexto(a), Textos.dinheiro(saldo));
        }
        if ("ORDEM_SERVICO".equals(t) || "ORDEM".equals(t)) {
            OrdemServico o = ordemRepository.findById(id)
                    .orElseThrow(() -> new NaoEncontradoException("Ordem de serviço não encontrada"));
            if (!o.getCliente().getId().equals(clienteId)) {
                throw new AcessoNegadoException("Esta ordem de serviço não pertence ao seu cadastro");
            }
            if ("CANCELADA".equals(o.getStatus())) {
                throw new ConflitoException("Esta ordem de serviço foi cancelada e não pode ser paga");
            }
            BigDecimal saldo = o.getValorTotal().subtract(valores.pagoOrdem(o));
            exigirSaldo(saldo);
            return new Cobranca("OS-" + o.getId(), "Oficina Web - Ordem " + OrdemServicoService.numero(o),
                    Textos.veiculo(o.getVeiculo()), Textos.dinheiro(saldo));
        }
        throw new IllegalArgumentException("Tipo de pagamento inválido. Use AGENDAMENTO ou ORDEM_SERVICO");
    }

    private void exigirSaldo(BigDecimal saldo) {
        if (saldo.signum() <= 0) {
            throw new ConflitoException("Este item já está pago");
        }
    }

    // -- confirmação (retorno do cliente e webhook)

    /* Chamado quando o cliente volta do Mercado Pago: consulta o pagamento e registra se aprovado */
    public Map<String, Object> sincronizar(SincronizarReq req, Usuario usuario) {
        if (req == null || req.referencia() == null) {
            throw new IllegalArgumentException("Informe a referência do pagamento");
        }
        Matcher m = REFERENCIA.matcher(req.referencia().trim());
        if (!m.matches()) {
            throw new IllegalArgumentException("Referência de pagamento inválida");
        }
        String referencia = m.group(0);
        tx.execute(status -> {
            verificarDono(m.group(1), Long.parseLong(m.group(2)), usuario);
            return null;
        });

        Map<String, Object> mp;
        if (req.paymentId() != null && !req.paymentId().isBlank() && !"null".equals(req.paymentId())) {
            mp = mercadoPago.buscarPagamento(req.paymentId().trim());
            if (!referencia.equals(Mapas.texto(mp, "external_reference"))) {
                throw new AcessoNegadoException("Este pagamento não pertence ao item informado");
            }
        } else {
            mp = escolherPagamento(Mapas.lista(mercadoPago.buscarPagamentosPorReferencia(referencia), "results"));
        }
        if (mp == null) {
            return sincronizacao("NENHUM", "Nenhum pagamento foi encontrado para este item ainda.", null);
        }
        return processar(mp);
    }

    /* Notificação do Mercado Pago (sempre confirmamos o pagamento consultando a API deles) */
    public void webhook(Map<String, Object> corpo, Map<String, String> params) {
        try {
            String tipo = params.get("type") != null ? params.get("type") : params.get("topic");
            if (tipo == null) {
                tipo = Mapas.texto(corpo, "type");
            }
            String id = params.get("data.id") != null ? params.get("data.id") : params.get("id");
            if (id == null) {
                id = Mapas.texto(corpo, "data", "id");
            }
            if (!"payment".equals(tipo) || id == null || id.isBlank()) {
                return;
            }
            Map<String, Object> mp = mercadoPago.buscarPagamento(id);
            if ("approved".equals(Mapas.texto(mp, "status"))) {
                registrarAprovado(mp);
            }
        } catch (Exception e) {
            log.warn("Falha ao processar o webhook do Mercado Pago: {}", e.getMessage());
        }
    }

    private Map<String, Object> processar(Map<String, Object> mp) {
        String status = Mapas.texto(mp, "status");
        if ("approved".equals(status)) {
            Pagamento p = registrarAprovado(mp);
            Map<String, Object> dto = tx.execute(s -> resposta(pagamentoRepository.findById(p.getId()).orElseThrow()));
            return sincronizacao("APROVADO", "Pagamento aprovado! O comprovante foi registrado e enviado à oficina.", dto);
        }
        if ("pending".equals(status) || "in_process".equals(status) || "authorized".equals(status)) {
            return sincronizacao("PENDENTE",
                    "Pagamento em análise. Assim que o Mercado Pago confirmar, ele será registrado automaticamente.", null);
        }
        return sincronizacao("RECUSADO", "O pagamento não foi concluído. Você pode tentar novamente.", null);
    }

    private Map<String, Object> sincronizacao(String status, String mensagem, Map<String, Object> pagamento) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("status", status);
        r.put("mensagem", mensagem);
        r.put("pagamento", pagamento);
        return r;
    }

    private Map<String, Object> escolherPagamento(List<Map<String, Object>> resultados) {
        if (resultados.isEmpty()) {
            return null;
        }
        for (Map<String, Object> r : resultados) {
            if ("approved".equals(Mapas.texto(r, "status"))) {
                return r;
            }
        }
        return resultados.get(0);
    }

    /** Grava o pagamento aprovado (idempotente) e avisa administrador e cliente. */
    public Pagamento registrarAprovado(Map<String, Object> mp) {
        synchronized (trava) {
            return tx.execute(status -> registrarInterno(mp));
        }
    }

    private Pagamento registrarInterno(Map<String, Object> mp) {
        String mpId = Mapas.texto(mp, "id");
        if (mpId == null) {
            throw new IllegalArgumentException("Pagamento sem identificação");
        }
        Optional<Pagamento> existente = pagamentoRepository.findByMpPaymentId(mpId);
        if (existente.isPresent()) {
            return existente.get();
        }
        String ref = Mapas.texto(mp, "external_reference");
        Matcher m = REFERENCIA.matcher(ref == null ? "" : ref);
        if (!m.matches()) {
            throw new IllegalArgumentException("Pagamento sem referência do sistema");
        }
        long refId = Long.parseLong(m.group(2));

        Pagamento p = new Pagamento();
        Cliente cliente;
        String descricao;
        Agendamento agendamentoDaCobranca;
        if ("AG".equals(m.group(1))) {
            Agendamento a = agendamentoRepository.findById(refId)
                    .orElseThrow(() -> new NaoEncontradoException("Agendamento do pagamento não encontrado"));
            p.setAgendamento(a);
            cliente = a.getCliente();
            descricao = "Agendamento #" + a.getId() + " - " + valores.servicosTexto(a);
            agendamentoDaCobranca = a;
        } else {
            OrdemServico o = ordemRepository.findById(refId)
                    .orElseThrow(() -> new NaoEncontradoException("Ordem de serviço do pagamento não encontrada"));
            p.setOrdemServico(o);
            cliente = o.getCliente();
            descricao = "Ordem " + OrdemServicoService.numero(o) + " - " + Textos.veiculo(o.getVeiculo());
            agendamentoDaCobranca = o.getAgendamento();
        }

        BigDecimal valor = Mapas.decimal(mp, "transaction_amount").setScale(2, RoundingMode.HALF_UP);
        String forma = formaPagamento(Mapas.texto(mp, "payment_type_id"));
        p.setValor(valor);
        p.setFormaPagamento(forma);
        p.setDataPagamento(dataAprovacao(Mapas.texto(mp, "date_approved")));
        p.setStatus(Pagamento.APROVADO);
        p.setMpPaymentId(mpId);
        p.setMpPreferenceId(Mapas.texto(mp, "preference_id"));
        p.setPagadorEmail(Mapas.texto(mp, "payer", "email"));
        p.setMetodo(Mapas.texto(mp, "payment_method_id"));
        p.setParcelas(Mapas.inteiro(mp, 1, "installments"));
        p.setDescricao(descricao.length() > 255 ? descricao.substring(0, 254) + "…" : descricao);
        p = pagamentoRepository.save(p);

        // agendamento pendente é confirmado quando o item fica quitado
        if (agendamentoDaCobranca != null && "PENDENTE".equals(agendamentoDaCobranca.getStatus())) {
            BigDecimal saldo = "AG".equals(m.group(1))
                    ? valores.totalAgendamento(agendamentoDaCobranca).subtract(valores.pagoAgendamento(agendamentoDaCobranca))
                    : p.getOrdemServico().getValorTotal().subtract(valores.pagoOrdem(p.getOrdemServico()));
            if (saldo.signum() <= 0) {
                agendamentoDaCobranca.setStatus("CONFIRMADO");
                agendamentoRepository.save(agendamentoDaCobranca);
            }
        }

        String numero = numeroComprovante(p);
        notificacaoService.notificarAdmins("Pagamento recebido",
                cliente.getNome() + " pagou " + Textos.moeda(valor) + " (" + rotuloForma(forma) + ") referente ao "
                        + descricao + ". Comprovante " + numero + " disponível em Pagamentos.");
        notificacaoService.notificarCliente(cliente, "Pagamento aprovado",
                "Recebemos seu pagamento de " + Textos.moeda(valor) + " referente ao " + descricao
                        + ". Comprovante " + numero + ".");
        return p;
    }

    // ---------------- consultas ----------------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar(Usuario usuario) {
        List<Pagamento> lista = acesso.admin(usuario)
                ? pagamentoRepository.findAllByOrderByDataPagamentoDescIdDesc()
                : pagamentoRepository.findDoCliente(acesso.clienteId(usuario));
        return lista.stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> comprovante(Long id, Usuario usuario) {
        Pagamento p = pagamentoRepository.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Pagamento não encontrado"));
        if (!acesso.admin(usuario) && !clienteDe(p).getId().equals(acesso.clienteId(usuario))) {
            throw new AcessoNegadoException("Este pagamento não pertence ao seu cadastro");
        }
        return resposta(p);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> resumo() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("quantidade", pagamentoRepository.contarAprovados());
        r.put("totalRecebido", Textos.dinheiro(pagamentoRepository.somaTotal()));
        List<Pagamento> todos = pagamentoRepository.findAllByOrderByDataPagamentoDescIdDesc();
        r.put("ultimoPagamento", todos.isEmpty() ? null : resposta(todos.get(0)));
        return r;
    }

    public Map<String, Object> resposta(Pagamento p) {
        Cliente cliente = clienteDe(p);
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", p.getId());
        r.put("numeroComprovante", numeroComprovante(p));
        r.put("valor", p.getValor());
        r.put("formaPagamento", p.getFormaPagamento());
        r.put("metodo", p.getMetodo());
        r.put("parcelas", p.getParcelas());
        r.put("status", p.getStatus());
        r.put("dataPagamento", p.getDataPagamento().toString());
        r.put("referencia", p.getAgendamento() != null ? "AG-" + p.getAgendamento().getId()
                : "OS-" + p.getOrdemServico().getId());
        r.put("descricao", p.getDescricao());
        r.put("clienteNome", cliente.getNome());
        r.put("pagadorEmail", p.getPagadorEmail());
        r.put("mpPaymentId", p.getMpPaymentId());
        return r;
    }

    public static String numeroComprovante(Pagamento p) {
        return String.format("PIDA-%d-%06d", p.getDataPagamento().getYear(), p.getId());
    }

    // ---------------- auxiliares ----------------

    private Cliente clienteDe(Pagamento p) {
        return p.getAgendamento() != null ? p.getAgendamento().getCliente() : p.getOrdemServico().getCliente();
    }

    private void verificarDono(String tipo, Long id, Usuario usuario) {
        if (acesso.admin(usuario)) {
            return;
        }
        Long donoId = "AG".equals(tipo)
                ? agendamentoRepository.findById(id)
                        .orElseThrow(() -> new NaoEncontradoException("Agendamento não encontrado"))
                        .getCliente().getId()
                : ordemRepository.findById(id)
                        .orElseThrow(() -> new NaoEncontradoException("Ordem de serviço não encontrada"))
                        .getCliente().getId();
        if (!donoId.equals(acesso.clienteId(usuario))) {
            throw new AcessoNegadoException("Este item não pertence ao seu cadastro");
        }
    }

    private String formaPagamento(String tipoMp) {
        if (tipoMp == null) {
            return "OUTRO";
        }
        return switch (tipoMp) {
            case "credit_card" -> "CARTAO_CREDITO";
            case "debit_card", "prepaid_card" -> "CARTAO_DEBITO";
            case "bank_transfer" -> "PIX";
            case "ticket", "atm" -> "BOLETO";
            case "account_money" -> "SALDO_MERCADO_PAGO";
            default -> "OUTRO";
        };
    }

    private String rotuloForma(String forma) {
        return switch (forma) {
            case "CARTAO_CREDITO" -> "cartão de crédito";
            case "CARTAO_DEBITO" -> "cartão de débito";
            case "PIX" -> "Pix";
            case "BOLETO" -> "boleto";
            case "SALDO_MERCADO_PAGO" -> "saldo Mercado Pago";
            default -> "outra forma";
        };
    }

    private LocalDateTime dataAprovacao(String texto) {
        try {
            if (texto != null && !texto.isBlank()) {
                return OffsetDateTime.parse(texto).atZoneSameInstant(AgendaService.ZONA).toLocalDateTime();
            }
        } catch (Exception e) {
            // usa o horário atual
        }
        return LocalDateTime.now(AgendaService.ZONA);
    }

    private String semBarraFinal(String url) {
        String u = url == null ? "" : url.trim();
        return u.endsWith("/") ? u.substring(0, u.length() - 1) : u;
    }
}
