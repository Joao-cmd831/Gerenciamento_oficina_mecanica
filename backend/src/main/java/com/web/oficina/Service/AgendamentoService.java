package com.web.oficina.Service;

import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.Servico;
import com.web.oficina.Model.Veiculo;
import com.web.oficina.Repository.AgendamentoRepository;
import com.web.oficina.Repository.ClienteRepository;
import com.web.oficina.Repository.ServicoRepository;
import com.web.oficina.Repository.VeiculoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class AgendamentoService {

    private final AgendamentoRepository agendamentoRepository;
    private final ClienteRepository clienteRepository;
    private final VeiculoRepository veiculoRepository;
    private final ServicoRepository servicoRepository;
    private final NotificacaoService notificacaoService;
    private final AgendaService agendaService;

    public AgendamentoService(
            AgendamentoRepository agendamentoRepository,
            ClienteRepository clienteRepository,
            VeiculoRepository veiculoRepository,
            ServicoRepository servicoRepository,
            NotificacaoService notificacaoService,
            AgendaService agendaService) {

        this.agendamentoRepository = agendamentoRepository;
        this.clienteRepository = clienteRepository;
        this.veiculoRepository = veiculoRepository;
        this.servicoRepository = servicoRepository;
        this.notificacaoService = notificacaoService;
        this.agendaService = agendaService;
    }

    public Agendamento cadastrar(
            LocalDate data,
            LocalTime horario,
            Long clienteId,
            Long veiculoId,
            List<Long> servicoIds) {

        if (data.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException(
                    "A data do agendamento não pode estar no passado");
        }

        if (data.equals(LocalDate.now())
                && horario.isBefore(LocalTime.now())) {
            throw new IllegalArgumentException(
                    "O horário do agendamento não pode estar no passado");
        }

        if (servicoIds == null || servicoIds.isEmpty()) {
            throw new IllegalArgumentException(
                "O agendamento precisa ter pelo menos um serviço");
        }

        Cliente cliente = clienteRepository.findById(clienteId)
                .orElseThrow(() ->
                    new IllegalArgumentException("Cliente não encontrado"));

        Veiculo veiculo = veiculoRepository.findById(veiculoId)
                .orElseThrow(() ->
                    new IllegalArgumentException("Veículo não encontrado"));

        if (!veiculo.getCliente().getId().equals(clienteId)) {
            throw new IllegalArgumentException(
                "Este veículo não pertence ao cliente informado");
        }

        // dia de funcionamento, horário do expediente e vagas (mantém a mensagem "Este horário já está ocupado")
        agendaService.validarHorario(data, horario);

        List<Servico> servicos = new ArrayList<>();

        for (Long servicoId : servicoIds) {
            Servico servico = servicoRepository.findById(servicoId)
                    .orElseThrow(() ->
                            new IllegalArgumentException(
                                    "Serviço não encontrado: " + servicoId));

            if (!Boolean.TRUE.equals(servico.getAtivo())) {
                throw new IllegalArgumentException(
                        "O serviço está inativo: " + servico.getNome());
            }

            if (servicos.stream().noneMatch(
                    s -> s.getId().equals(servicoId))) {
                servicos.add(servico);
            }
        }

        Agendamento agendamento = new Agendamento();
        agendamento.setDataAgendamento(data);
        agendamento.setHorario(horario);
        agendamento.setStatus("PENDENTE");
        agendamento.setCliente(cliente);
        agendamento.setVeiculo(veiculo);
        agendamento.setServicos(servicos);

        Agendamento salvo = agendamentoRepository.save(agendamento);

        notificacaoService.notificarAdmins("Novo agendamento",
                cliente.getNome() + " agendou para " + data + " às " + horario.withSecond(0).withNano(0)
                        + " (" + veiculo.getMarca() + " " + veiculo.getModelo() + " - " + veiculo.getPlaca() + ").");
        return salvo;
    }

    public List<Agendamento> listar() {
        return agendamentoRepository.findAll();
    }

    public Agendamento buscarPorId(Long id) {
        return agendamentoRepository.findById(id)
                .orElseThrow(() ->
                    new IllegalArgumentException(
                        "Agendamento não encontrado"));
    }

    public Agendamento cancelar(Long id) {
        Agendamento agendamento = buscarPorId(id);
        agendamento.setStatus("CANCELADO");
        return agendamentoRepository.save(agendamento);
    }

    /** Cancela e avisa a outra parte: o cliente (se foi a oficina) ou os administradores (se foi o cliente). */
    public Agendamento cancelar(Long id, boolean canceladoPelaOficina) {
        Agendamento agendamento = cancelar(id);
        String quando = agendamento.getDataAgendamento() + " às "
                + agendamento.getHorario().withSecond(0).withNano(0);
        if (canceladoPelaOficina) {
            notificacaoService.notificarCliente(agendamento.getCliente(), "Agendamento cancelado",
                    "Seu agendamento de " + quando + " foi cancelado pela oficina.");
        } else {
            notificacaoService.notificarAdmins("Agendamento cancelado",
                    agendamento.getCliente().getNome() + " cancelou o agendamento de " + quando + ".");
        }
        return agendamento;
    }

    @Transactional
public void excluir(Long id) {
    Agendamento agendamento = buscarPorId(id);

    // Remove os vínculos entre o agendamento e os serviços
    agendamento.getServicos().clear();

    // Persiste a remoção dos vínculos antes de excluir
    agendamentoRepository.flush();

    // Exclui o agendamento
    agendamentoRepository.delete(agendamento);

    // Executa a exclusão no banco ainda dentro da transação
    agendamentoRepository.flush();
    } 
}
