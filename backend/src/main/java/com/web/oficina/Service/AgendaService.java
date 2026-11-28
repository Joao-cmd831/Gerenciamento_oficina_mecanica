package com.web.oficina.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Servico;
import com.web.oficina.Repository.AgendamentoRepository;

/** Consultas ricas de agendamento, disponibilidade de horários e mudança de status pelo administrador. */
@Service
public class AgendaService {

    public static final ZoneId ZONA = ZoneId.of("America/Sao_Paulo");

    private final AgendamentoRepository agendamentoRepository;
    private final ValoresService valores;
    private final AgendaConfig config;
    private final NotificacaoService notificacaoService;

    public AgendaService(AgendamentoRepository agendamentoRepository, ValoresService valores,
                         AgendaConfig config, NotificacaoService notificacaoService) {
        this.agendamentoRepository = agendamentoRepository;
        this.valores = valores;
        this.config = config;
        this.notificacaoService = notificacaoService;
    }

    // ---------------- listagens ----------------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> meus(Long clienteId) {
        return agendamentoRepository.findByCliente_IdOrderByDataAgendamentoDescHorarioDesc(clienteId)
                .stream().map(this::rico).toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> todos() {
        return agendamentoRepository.findAllByOrderByDataAgendamentoDescHorarioDesc()
                .stream().map(this::rico).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detalhe(Long id) {
        return rico(buscar(id));
    }

    /** Monta o agendamento no formato "rico" (deve ser chamado dentro de uma transação). */
    public Map<String, Object> rico(Agendamento a) {
        BigDecimal total = valores.totalAgendamento(a);
        BigDecimal pago = valores.pagoAgendamento(a);
        Long ordemId = null;
        Optional<OrdemServico> ordem = valores.ordemAtiva(a.getId());
        if (ordem.isPresent()) {
            ordemId = ordem.get().getId();
            total = ordem.get().getValorTotal();
            pago = valores.pagoOrdem(ordem.get());
        }
        BigDecimal saldo = total.subtract(pago).max(BigDecimal.ZERO);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", a.getId());
        r.put("dataAgendamento", a.getDataAgendamento().toString());
        r.put("horario", Textos.hora(a.getHorario()));
        r.put("status", a.getStatus());
        r.put("clienteId", a.getCliente().getId());
        r.put("clienteNome", a.getCliente().getNome());
        r.put("veiculoId", a.getVeiculo().getId());
        r.put("veiculoDescricao", Textos.veiculo(a.getVeiculo()));
        List<Map<String, Object>> servicos = new ArrayList<>();
        for (Servico s : a.getServicos()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", s.getId());
            item.put("nome", s.getNome());
            item.put("preco", s.getPreco());
            servicos.add(item);
        }
        r.put("servicos", servicos);
        r.put("valorTotal", total);
        r.put("valorPago", pago);
        r.put("saldo", saldo);
        r.put("pago", total.signum() > 0 && saldo.signum() == 0);
        r.put("ordemServicoId", ordemId);
        return r;
    }

    // ---------------- disponibilidade ----------------

    @Transactional(readOnly = true)
    public Map<String, Object> disponibilidade(LocalDate data) {
        List<Map<String, Object>> horarios = new ArrayList<>();
        if (config.funcionaNo(data)) {
            LocalDateTime agora = LocalDateTime.now(ZONA);
            for (LocalTime h : config.horarios()) {
                boolean passado = data.isBefore(agora.toLocalDate())
                        || (data.equals(agora.toLocalDate()) && !h.isAfter(agora.toLocalTime()));
                long ocupadas = agendamentoRepository
                        .countByDataAgendamentoAndHorarioAndStatusNot(data, h, "CANCELADO");
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("horario", Textos.hora(h));
                item.put("disponivel", !passado && ocupadas < config.getVagasPorHorario());
                horarios.add(item);
            }
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("data", data.toString());
        r.put("horarios", horarios);
        return r;
    }

    /** Valida data e horário de um novo agendamento contra a grade configurada (dia útil, horário da grade, vagas). */
    public void validarHorario(LocalDate data, LocalTime horario) {
        if (!config.funcionaNo(data)) {
            throw new IllegalArgumentException("A oficina não funciona neste dia");
        }
        if (!config.horarios().contains(horario.withSecond(0).withNano(0))) {
            throw new IllegalArgumentException("Horário fora do expediente da oficina");
        }
        long ocupadas = agendamentoRepository
                .countByDataAgendamentoAndHorarioAndStatusNot(data, horario, "CANCELADO");
        if (ocupadas >= config.getVagasPorHorario()) {
            throw new IllegalArgumentException("Este horário já está ocupado");
        }
    }

    // ---------------- status (administrador) ----------------

    @Transactional
    public Map<String, Object> alterarStatus(Long id, String novo) {
        if (novo == null || novo.isBlank()) {
            throw new IllegalArgumentException("Informe o novo status");
        }
        String destino = novo.trim().toUpperCase();
        Agendamento a = buscar(id);
        String atual = a.getStatus();
        boolean permitido = switch (atual) {
            case "PENDENTE" -> destino.equals("CONFIRMADO") || destino.equals("CANCELADO");
            case "CONFIRMADO" -> destino.equals("CONCLUIDO") || destino.equals("CANCELADO");
            default -> false;
        };
        if (!permitido) {
            throw new ConflitoException("Não é possível mudar o agendamento de " + atual + " para " + destino);
        }
        a.setStatus(destino);
        agendamentoRepository.save(a);

        String dataHora = a.getDataAgendamento() + " às " + Textos.hora(a.getHorario());
        switch (destino) {
            case "CONFIRMADO" -> notificacaoService.notificarCliente(a.getCliente(), "Agendamento confirmado",
                    "Seu agendamento de " + dataHora + " foi confirmado.");
            case "CONCLUIDO" -> notificacaoService.notificarCliente(a.getCliente(), "Agendamento concluído",
                    "Seu agendamento de " + dataHora + " foi concluído.");
            default -> notificacaoService.notificarCliente(a.getCliente(), "Agendamento cancelado",
                    "Seu agendamento de " + dataHora + " foi cancelado pela oficina.");
        }
        return rico(a);
    }

    private Agendamento buscar(Long id) {
        return agendamentoRepository.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Agendamento não encontrado"));
    }
}
