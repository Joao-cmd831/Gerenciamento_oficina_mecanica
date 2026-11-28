package com.web.oficina.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Pagamento;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.AgendamentoRepository;
import com.web.oficina.Repository.AvaliacaoRepository;
import com.web.oficina.Repository.ClienteRepository;
import com.web.oficina.Repository.NotificacaoRepository;
import com.web.oficina.Repository.OrdemServicoRepository;
import com.web.oficina.Repository.PagamentoRepository;
import com.web.oficina.Repository.PecaRepository;
import com.web.oficina.Repository.VeiculoRepository;

/* Dashboards (administrador e cliente) e relatórios */
@Service
public class DashboardService {

    private static final String[] STATUS_ORDEM = {"ABERTA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"};

    private final ClienteRepository clienteRepository;
    private final VeiculoRepository veiculoRepository;
    private final AgendamentoRepository agendamentoRepository;
    private final OrdemServicoRepository ordemRepository;
    private final PecaRepository pecaRepository;
    private final PagamentoRepository pagamentoRepository;
    private final NotificacaoRepository notificacaoRepository;
    private final AvaliacaoRepository avaliacaoRepository;
    private final AgendaService agendaService;
    private final OrdemServicoService ordemService;
    private final PagamentoService pagamentoService;
    private final AgendaConfig config;
    private final AcessoService acesso;

    public DashboardService(ClienteRepository clienteRepository, VeiculoRepository veiculoRepository,
                            AgendamentoRepository agendamentoRepository, OrdemServicoRepository ordemRepository,
                            PecaRepository pecaRepository, PagamentoRepository pagamentoRepository,
                            NotificacaoRepository notificacaoRepository, AvaliacaoRepository avaliacaoRepository,
                            AgendaService agendaService, OrdemServicoService ordemService,
                            PagamentoService pagamentoService, AgendaConfig config, AcessoService acesso) {
        this.clienteRepository = clienteRepository;
        this.veiculoRepository = veiculoRepository;
        this.agendamentoRepository = agendamentoRepository;
        this.ordemRepository = ordemRepository;
        this.pecaRepository = pecaRepository;
        this.pagamentoRepository = pagamentoRepository;
        this.notificacaoRepository = notificacaoRepository;
        this.avaliacaoRepository = avaliacaoRepository;
        this.agendaService = agendaService;
        this.ordemService = ordemService;
        this.pagamentoService = pagamentoService;
        this.config = config;
        this.acesso = acesso;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> dashboard(Usuario usuario) {
        return acesso.admin(usuario) ? dashboardAdmin(usuario) : dashboardCliente(usuario);
    }

    private Map<String, Object> dashboardAdmin(Usuario usuario) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("perfil", AcessoService.ADMINISTRADOR);
        r.put("clientes", clienteRepository.count());
        r.put("veiculos", veiculoRepository.count());
        r.put("agendamentos", agendamentoRepository.count());
        r.put("agendamentosPendentes", agendamentoRepository.countByStatus("PENDENTE"));
        r.put("ordensAbertas", ordemRepository.countByStatus("ABERTA"));
        r.put("ordensEmAndamento", ordemRepository.countByStatus("EM_ANDAMENTO"));
        r.put("ordensConcluidas", ordemRepository.countByStatus("CONCLUIDA"));
        r.put("estoqueBaixo", pecaRepository.countByQuantidadeEstoqueLessThanEqual(config.getEstoqueMinimo()));
        r.put("pagamentosRecebidos", pagamentoRepository.contarAprovados());
        r.put("totalRecebido", Textos.dinheiro(pagamentoRepository.somaTotal()));
        r.put("servicosMaisProcurados", servicosMaisProcurados());
        List<Map<String, Object>> recentes = new ArrayList<>();
        for (Agendamento a : agendamentoRepository.findTop5ByOrderByIdDesc()) {
            recentes.add(agendaService.rico(a));
        }
        r.put("agendamentosRecentes", recentes);
        r.put("ultimasNotificacoes", ultimasNotificacoes(usuario));
        return r;
    }

    private Map<String, Object> dashboardCliente(Usuario usuario) {
        Long clienteId = acesso.clienteId(usuario);
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("perfil", AcessoService.CLIENTE);
        r.put("veiculos", veiculoRepository.findAllByCliente_Id(clienteId).size());

        List<Agendamento> meus = agendamentoRepository
                .findByCliente_IdOrderByDataAgendamentoDescHorarioDesc(clienteId);
        long pendentes = meus.stream().filter(a -> "PENDENTE".equals(a.getStatus())).count();
        r.put("agendamentosPendentes", pendentes);

        LocalDate hoje = LocalDate.now(AgendaService.ZONA);
        Agendamento proximo = null;
        for (Agendamento a : meus) { // lista em ordem decrescente: o último que atende é o mais próximo
            if (("PENDENTE".equals(a.getStatus()) || "CONFIRMADO".equals(a.getStatus()))
                    && !a.getDataAgendamento().isBefore(hoje)) {
                proximo = a;
            }
        }
        r.put("proximoAgendamento", proximo == null ? null : agendaService.rico(proximo));

        List<OrdemServico> ordens = ordemRepository.findByCliente_IdOrderByIdDesc(clienteId);
        r.put("ordensEmAndamento", ordens.stream()
                .filter(o -> "ABERTA".equals(o.getStatus()) || "EM_ANDAMENTO".equals(o.getStatus())).count());
        r.put("ordensConcluidas", ordens.stream().filter(o -> "CONCLUIDA".equals(o.getStatus())).count());

        BigDecimal pendente = BigDecimal.ZERO;
        for (Map<String, Object> p : pagamentoService.pendentes(usuario)) {
            pendente = pendente.add((BigDecimal) p.get("valor"));
        }
        r.put("valorPendente", Textos.dinheiro(pendente));
        BigDecimal pago = BigDecimal.ZERO;
        for (Pagamento p : pagamentoRepository.findDoCliente(clienteId)) {
            if (Pagamento.APROVADO.equals(p.getStatus())) {
                pago = pago.add(p.getValor());
            }
        }
        r.put("totalPago", Textos.dinheiro(pago));
        r.put("ultimasNotificacoes", ultimasNotificacoes(usuario));
        List<Map<String, Object>> recentes = new ArrayList<>();
        for (OrdemServico o : ordemRepository.findTop5ByCliente_IdOrderByIdDesc(clienteId)) {
            recentes.add(ordemService.resposta(o));
        }
        r.put("ordensRecentes", recentes);
        return r;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> relatorios() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("totalRecebido", Textos.dinheiro(pagamentoRepository.somaTotal()));

        YearMonth atual = YearMonth.now(AgendaService.ZONA);
        LocalDateTime desde = atual.minusMonths(5).atDay(1).atStartOfDay();
        Map<YearMonth, BigDecimal> porMes = new LinkedHashMap<>();
        for (int i = 5; i >= 0; i--) {
            porMes.put(atual.minusMonths(i), BigDecimal.ZERO);
        }
        for (Pagamento p : pagamentoRepository.aprovadosDesde(desde)) {
            YearMonth mes = YearMonth.from(p.getDataPagamento());
            porMes.computeIfPresent(mes, (k, v) -> v.add(p.getValor()));
        }
        List<Map<String, Object>> receita = new ArrayList<>();
        porMes.forEach((mes, total) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("mes", mes.toString());
            m.put("total", Textos.dinheiro(total));
            receita.add(m);
        });
        r.put("receitaPorMes", receita);

        Map<String, Object> porStatus = new LinkedHashMap<>();
        for (String s : STATUS_ORDEM) {
            porStatus.put(s, ordemRepository.countByStatus(s));
        }
        r.put("ordensPorStatus", porStatus);
        r.put("servicosMaisProcurados", servicosMaisProcurados());
        Double media = avaliacaoRepository.mediaNotas();
        r.put("mediaAvaliacoes", media == null ? null : Math.round(media * 10.0) / 10.0);
        return r;
    }

    private List<Map<String, Object>> servicosMaisProcurados() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Object[] linha : agendamentoRepository.servicosMaisProcurados()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("nome", String.valueOf(linha[0]));
            m.put("quantidade", ((Number) linha[1]).longValue());
            lista.add(m);
        }
        return lista;
    }

    private List<Map<String, Object>> ultimasNotificacoes(Usuario usuario) {
        return notificacaoRepository.findTop5ByUsuario_IdOrderByIdDesc(usuario.getId())
                .stream().map(NotificacaoService::resposta).toList();
    }
}
