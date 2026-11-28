package com.web.oficina.Service;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Servico;
import com.web.oficina.Repository.OrdemServicoRepository;
import com.web.oficina.Repository.PagamentoRepository;

/** Totais, valores pagos e saldos de agendamentos e ordens de serviço (usar dentro de transação). */
@Service
public class ValoresService {

    private final PagamentoRepository pagamentoRepository;
    private final OrdemServicoRepository ordemServicoRepository;

    public ValoresService(PagamentoRepository pagamentoRepository, OrdemServicoRepository ordemServicoRepository) {
        this.pagamentoRepository = pagamentoRepository;
        this.ordemServicoRepository = ordemServicoRepository;
    }

    public BigDecimal totalAgendamento(Agendamento a) {
        BigDecimal total = BigDecimal.ZERO;
        for (Servico s : a.getServicos()) {
            total = total.add(s.getPreco());
        }
        return Textos.dinheiro(total);
    }

    public BigDecimal pagoAgendamento(Agendamento a) {
        return Textos.dinheiro(pagamentoRepository.somaDoAgendamento(a.getId()));
    }

    /** Pago de uma OS = pagamentos feitos pela OS + pagamentos feitos antes pelo agendamento de origem. */
    public BigDecimal pagoOrdem(OrdemServico o) {
        BigDecimal pago = Textos.dinheiro(pagamentoRepository.somaDaOrdem(o.getId()));
        if (o.getAgendamento() != null) {
            pago = pago.add(Textos.dinheiro(pagamentoRepository.somaDoAgendamento(o.getAgendamento().getId())));
        }
        return Textos.dinheiro(pago);
    }

    /** OS ativa (não cancelada) ligada ao agendamento, se existir. */
    public Optional<OrdemServico> ordemAtiva(Long agendamentoId) {
        return ordemServicoRepository.findFirstByAgendamento_IdAndStatusNotOrderByIdDesc(agendamentoId, "CANCELADA");
    }

    public String servicosTexto(Agendamento a) {
        StringBuilder sb = new StringBuilder();
        for (Servico s : a.getServicos()) {
            if (sb.length() > 0) {
                sb.append(", ");
            }
            sb.append(s.getNome());
        }
        return sb.toString();
    }
}
