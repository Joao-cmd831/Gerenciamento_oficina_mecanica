package com.web.oficina.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Agendamento;
import com.web.oficina.Model.Avaliacao;
import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.ItemPecaOs;
import com.web.oficina.Model.ItemServicoOs;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Peca;
import com.web.oficina.Model.Requisicoes.ItemPecaReq;
import com.web.oficina.Model.Requisicoes.ItemServicoReq;
import com.web.oficina.Model.Requisicoes.OrdemReq;
import com.web.oficina.Model.Servico;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Model.Veiculo;
import com.web.oficina.Repository.AgendamentoRepository;
import com.web.oficina.Repository.AvaliacaoRepository;
import com.web.oficina.Repository.ClienteRepository;
import com.web.oficina.Repository.OrdemServicoRepository;
import com.web.oficina.Repository.PecaRepository;
import com.web.oficina.Repository.ServicoRepository;
import com.web.oficina.Repository.VeiculoRepository;

/* Ordens de serviço: serviços e peças da OS, controle de estoque, status e notificações.
  Status: ABERTA -> EM_ANDAMENTO -> CONCLUIDA (ou CANCELADA). */
@Service
public class OrdemServicoService {

    private final OrdemServicoRepository ordemRepository;
    private final ClienteRepository clienteRepository;
    private final VeiculoRepository veiculoRepository;
    private final AgendamentoRepository agendamentoRepository;
    private final ServicoRepository servicoRepository;
    private final PecaRepository pecaRepository;
    private final AvaliacaoRepository avaliacaoRepository;
    private final ValoresService valores;
    private final AgendaConfig config;
    private final NotificacaoService notificacaoService;
    private final AcessoService acesso;

    public OrdemServicoService(OrdemServicoRepository ordemRepository, ClienteRepository clienteRepository,
                               VeiculoRepository veiculoRepository, AgendamentoRepository agendamentoRepository,
                               ServicoRepository servicoRepository, PecaRepository pecaRepository,
                               AvaliacaoRepository avaliacaoRepository, ValoresService valores,
                               AgendaConfig config, NotificacaoService notificacaoService, AcessoService acesso) {
        this.ordemRepository = ordemRepository;
        this.clienteRepository = clienteRepository;
        this.veiculoRepository = veiculoRepository;
        this.agendamentoRepository = agendamentoRepository;
        this.servicoRepository = servicoRepository;
        this.pecaRepository = pecaRepository;
        this.avaliacaoRepository = avaliacaoRepository;
        this.valores = valores;
        this.config = config;
        this.notificacaoService = notificacaoService;
        this.acesso = acesso;
    }

    // ---------------- consultas ----------------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar(Usuario usuario) {
        List<OrdemServico> lista = acesso.admin(usuario)
                ? ordemRepository.findAllByOrderByIdDesc()
                : ordemRepository.findByCliente_IdOrderByIdDesc(acesso.clienteId(usuario));
        return lista.stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> buscar(Long id, Usuario usuario) {
        OrdemServico o = obter(id);
        if (!acesso.admin(usuario) && !o.getCliente().getId().equals(acesso.clienteId(usuario))) {
            throw new AcessoNegadoException("Esta ordem de serviço não pertence ao seu cadastro");
        }
        return resposta(o);
    }

    // ---------------- criação e edição (administrador) ----------------

    @Transactional
    public Map<String, Object> criar(OrdemReq req) {
        if (req == null || req.clienteId() == null || req.veiculoId() == null) {
            throw new IllegalArgumentException("Informe o cliente e o veículo");
        }
        Cliente cliente = clienteRepository.findById(req.clienteId())
                .orElseThrow(() -> new NaoEncontradoException("Cliente não encontrado"));
        Veiculo veiculo = veiculoRepository.findById(req.veiculoId())
                .orElseThrow(() -> new NaoEncontradoException("Veículo não encontrado"));
        if (!veiculo.getCliente().getId().equals(cliente.getId())) {
            throw new IllegalArgumentException("Este veículo não pertence ao cliente informado");
        }
        Agendamento agendamento = null;
        if (req.agendamentoId() != null) {
            agendamento = agendamentoRepository.findById(req.agendamentoId())
                    .orElseThrow(() -> new NaoEncontradoException("Agendamento não encontrado"));
            if (!agendamento.getCliente().getId().equals(cliente.getId())) {
                throw new IllegalArgumentException("O agendamento não pertence ao cliente informado");
            }
            if ("CANCELADO".equals(agendamento.getStatus())) {
                throw new ConflitoException("O agendamento informado está cancelado");
            }
            if (valores.ordemAtiva(agendamento.getId()).isPresent()) {
                throw new ConflitoException("Este agendamento já possui uma ordem de serviço");
            }
        }

        OrdemServico o = new OrdemServico();
        o.setCliente(cliente);
        o.setVeiculo(veiculo);
        o.setAgendamento(agendamento);
        o.setStatus("ABERTA");
        o.setDataAbertura(LocalDateTime.now(AgendaService.ZONA));
        aplicarItens(o, req, true);
        o = ordemRepository.save(o);

        if (agendamento != null && "PENDENTE".equals(agendamento.getStatus())) {
            agendamento.setStatus("CONFIRMADO");
            agendamentoRepository.save(agendamento);
        }
        notificacaoService.notificarCliente(cliente, "Nova ordem de serviço",
                "Foi aberta a ordem " + numero(o) + " para o veículo " + Textos.veiculo(veiculo)
                        + " no valor de " + Textos.moeda(o.getValorTotal()) + ".");
        return resposta(o);
    }

    @Transactional
    public Map<String, Object> criarDeAgendamento(Long agendamentoId) {
        Agendamento a = agendamentoRepository.findById(agendamentoId)
                .orElseThrow(() -> new NaoEncontradoException("Agendamento não encontrado"));
        if (a.getServicos().isEmpty()) {
            throw new IllegalArgumentException("O agendamento não possui serviços");
        }
        List<ItemServicoReq> itens = new ArrayList<>();
        for (Servico s : a.getServicos()) {
            itens.add(new ItemServicoReq(s.getId(), 1));
        }
        return criar(new OrdemReq(a.getCliente().getId(), a.getVeiculo().getId(), a.getId(), itens, List.of()));
    }

    @Transactional
    public Map<String, Object> atualizar(Long id, OrdemReq req) {
        OrdemServico o = obter(id);
        if (!"ABERTA".equals(o.getStatus()) && !"EM_ANDAMENTO".equals(o.getStatus())) {
            throw new ConflitoException("Só é possível editar ordens abertas ou em andamento");
        }
        if (req != null && req.clienteId() != null && !req.clienteId().equals(o.getCliente().getId())) {
            throw new IllegalArgumentException("Não é possível trocar o cliente de uma ordem de serviço");
        }
        if (req != null && req.veiculoId() != null && !req.veiculoId().equals(o.getVeiculo().getId())) {
            Veiculo v = veiculoRepository.findById(req.veiculoId())
                    .orElseThrow(() -> new NaoEncontradoException("Veículo não encontrado"));
            if (!v.getCliente().getId().equals(o.getCliente().getId())) {
                throw new IllegalArgumentException("Este veículo não pertence ao cliente da ordem");
            }
            o.setVeiculo(v);
        }
        aplicarItens(o, req, false);
        return resposta(ordemRepository.save(o));
    }

    // ---------------- status (administrador) ----------------

    @Transactional
    public Map<String, Object> alterarStatus(Long id, String novo) {
        if (novo == null || novo.isBlank()) {
            throw new IllegalArgumentException("Informe o novo status");
        }
        String destino = novo.trim().toUpperCase();
        OrdemServico o = obter(id);
        String atual = o.getStatus();
        boolean permitido = switch (atual) {
            case "ABERTA" -> destino.equals("EM_ANDAMENTO") || destino.equals("CANCELADA");
            case "EM_ANDAMENTO" -> destino.equals("CONCLUIDA") || destino.equals("CANCELADA");
            default -> false;
        };
        if (!permitido) {
            throw new ConflitoException("Não é possível mudar a ordem de " + atual + " para " + destino);
        }
        o.setStatus(destino);
        switch (destino) {
            case "CONCLUIDA" -> {
                o.setDataFinalizacao(LocalDateTime.now(AgendaService.ZONA));
                Agendamento ag = o.getAgendamento();
                if (ag != null && !"CANCELADO".equals(ag.getStatus()) && !"CONCLUIDO".equals(ag.getStatus())) {
                    ag.setStatus("CONCLUIDO");
                    agendamentoRepository.save(ag);
                }
                notificacaoService.notificarCliente(o.getCliente(), "Ordem de serviço concluída",
                        "A ordem " + numero(o) + " foi concluída. Você já pode avaliar o atendimento.");
            }
            case "CANCELADA" -> {
                devolverPecas(o);
                notificacaoService.notificarCliente(o.getCliente(), "Ordem de serviço cancelada",
                        "A ordem " + numero(o) + " foi cancelada.");
            }
            default -> notificacaoService.notificarCliente(o.getCliente(), "Ordem de serviço em andamento",
                    "A ordem " + numero(o) + " está em andamento.");
        }
        return resposta(ordemRepository.save(o));
    }

    // ---------------- itens, valor e estoque ----------------

    /** Substitui serviços e peças da OS, ajustando o estoque pela diferença e recalculando o total. */
    private void aplicarItens(OrdemServico o, OrdemReq req, boolean nova) {
        Map<Long, Integer> servicosNovos = agrupar(req == null ? null : req.servicos(), true);
        Map<Long, Integer> pecasNovas = agrupar(req == null ? null : req.pecas(), false);
        if (servicosNovos.isEmpty()) {
            throw new IllegalArgumentException("A ordem de serviço precisa ter pelo menos um serviço");
        }

        BigDecimal total = BigDecimal.ZERO;
        List<ItemServicoOs> itensServico = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : servicosNovos.entrySet()) {
            Servico s = servicoRepository.findById(e.getKey())
                    .orElseThrow(() -> new NaoEncontradoException("Serviço não encontrado: " + e.getKey()));
            boolean jaNaOrdem = !nova && o.getServicos().stream().anyMatch(i -> i.getServicoId().equals(s.getId()));
            if (!Boolean.TRUE.equals(s.getAtivo()) && !jaNaOrdem) {
                throw new IllegalArgumentException("O serviço está inativo: " + s.getNome());
            }
            itensServico.add(new ItemServicoOs(s.getId(), e.getValue()));
            total = total.add(s.getPreco().multiply(BigDecimal.valueOf(e.getValue())));
        }

        Map<Long, Integer> pecasAntigas = new HashMap<>();
        if (!nova) {
            for (ItemPecaOs i : o.getPecas()) {
                pecasAntigas.merge(i.getPecaId(), i.getQuantidade(), Integer::sum);
            }
        }
        List<ItemPecaOs> itensPeca = new ArrayList<>();
        List<Peca> baixas = new ArrayList<>();
        Map<Long, Peca> cache = new HashMap<>();

        // 1) valida o estoque necessário (diferença entre o novo e o antigo)
        for (Map.Entry<Long, Integer> e : pecasNovas.entrySet()) {
            Peca p = pecaRepository.findById(e.getKey())
                    .orElseThrow(() -> new NaoEncontradoException("Peça não encontrada: " + e.getKey()));
            cache.put(p.getId(), p);
            int delta = e.getValue() - pecasAntigas.getOrDefault(p.getId(), 0);
            if (delta > p.getQuantidadeEstoque()) {
                throw new IllegalArgumentException("Estoque insuficiente para " + p.getNome()
                        + " (disponível: " + p.getQuantidadeEstoque() + ")");
            }
            itensPeca.add(new ItemPecaOs(p.getId(), e.getValue()));
            total = total.add(p.getPreco().multiply(BigDecimal.valueOf(e.getValue())));
        }
        // 2) aplica as diferenças no estoque (inclui peças removidas da OS)
        Map<Long, Integer> todas = new HashMap<>(pecasAntigas);
        pecasNovas.forEach((k, v) -> todas.merge(k, 0, Integer::sum));
        for (Long pecaId : todas.keySet()) {
            int delta = pecasNovas.getOrDefault(pecaId, 0) - pecasAntigas.getOrDefault(pecaId, 0);
            if (delta == 0) {
                continue;
            }
            Peca p = cache.get(pecaId);
            if (p == null) {
                p = pecaRepository.findById(pecaId).orElse(null);
                if (p == null) {
                    continue;
                }
            }
            int antes = p.getQuantidadeEstoque();
            p.setQuantidadeEstoque(antes - delta);
            baixas.add(pecaRepository.save(p));
            avisarEstoqueBaixo(p, antes);
        }

        o.getServicos().clear();
        o.getServicos().addAll(itensServico);
        o.getPecas().clear();
        o.getPecas().addAll(itensPeca);
        o.setValorTotal(Textos.dinheiro(total));
    }

    private void devolverPecas(OrdemServico o) {
        for (ItemPecaOs i : o.getPecas()) {
            pecaRepository.findById(i.getPecaId()).ifPresent(p -> {
                p.setQuantidadeEstoque(p.getQuantidadeEstoque() + i.getQuantidade());
                pecaRepository.save(p);
            });
        }
    }

    private void avisarEstoqueBaixo(Peca p, int quantidadeAntes) {
        int minimo = config.getEstoqueMinimo();
        if (quantidadeAntes > minimo && p.getQuantidadeEstoque() <= minimo) {
            notificacaoService.notificarAdmins("Estoque baixo",
                    "A peça " + p.getNome() + " está com apenas " + p.getQuantidadeEstoque() + " unidade(s) em estoque.");
        }
    }

    /** Junta itens repetidos e valida as quantidades. */
    private Map<Long, Integer> agrupar(List<?> itens, boolean servico) {
        Map<Long, Integer> mapa = new LinkedHashMap<>();
        if (itens == null) {
            return mapa;
        }
        for (Object item : itens) {
            Long id;
            Integer qtd;
            if (servico) {
                ItemServicoReq i = (ItemServicoReq) item;
                id = i.servicoId();
                qtd = i.quantidade();
            } else {
                ItemPecaReq i = (ItemPecaReq) item;
                id = i.pecaId();
                qtd = i.quantidade();
            }
            if (id == null) {
                throw new IllegalArgumentException("Item sem identificação");
            }
            if (qtd == null || qtd <= 0) {
                throw new IllegalArgumentException("A quantidade de cada item deve ser maior que zero");
            }
            mapa.merge(id, qtd, Integer::sum);
        }
        return mapa;
    }

    // ---------------- resposta ----------------

    public Map<String, Object> resposta(OrdemServico o) {
        BigDecimal pago = valores.pagoOrdem(o);
        BigDecimal saldo = o.getValorTotal().subtract(pago).max(BigDecimal.ZERO);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", o.getId());
        r.put("numero", numero(o));
        r.put("dataAbertura", o.getDataAbertura().toString());
        r.put("dataFinalizacao", o.getDataFinalizacao() == null ? null : o.getDataFinalizacao().toString());
        r.put("status", o.getStatus());
        r.put("valorTotal", o.getValorTotal());
        r.put("clienteId", o.getCliente().getId());
        r.put("clienteNome", o.getCliente().getNome());
        r.put("veiculoId", o.getVeiculo().getId());
        r.put("veiculoDescricao", Textos.veiculo(o.getVeiculo()));
        r.put("agendamentoId", o.getAgendamento() == null ? null : o.getAgendamento().getId());

        List<Map<String, Object>> servicos = new ArrayList<>();
        for (ItemServicoOs i : o.getServicos()) {
            Servico s = servicoRepository.findById(i.getServicoId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("servicoId", i.getServicoId());
            m.put("nome", s == null ? "Serviço removido" : s.getNome());
            m.put("quantidade", i.getQuantidade());
            m.put("precoUnitario", s == null ? BigDecimal.ZERO : s.getPreco());
            servicos.add(m);
        }
        r.put("servicos", servicos);

        List<Map<String, Object>> pecas = new ArrayList<>();
        for (ItemPecaOs i : o.getPecas()) {
            Peca p = pecaRepository.findById(i.getPecaId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("pecaId", i.getPecaId());
            m.put("nome", p == null ? "Peça removida" : p.getNome());
            m.put("quantidade", i.getQuantidade());
            m.put("precoUnitario", p == null ? BigDecimal.ZERO : p.getPreco());
            pecas.add(m);
        }
        r.put("pecas", pecas);

        r.put("valorPago", pago);
        r.put("saldo", saldo);
        r.put("pago", o.getValorTotal().signum() > 0 && saldo.signum() == 0);

        Optional<Avaliacao> av = avaliacaoRepository.findByOrdemServico_Id(o.getId());
        if (av.isPresent()) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("nota", av.get().getNota());
            a.put("comentario", av.get().getComentario());
            a.put("data", av.get().getDataAvaliacao().toString());
            r.put("avaliacao", a);
        } else {
            r.put("avaliacao", null);
        }
        return r;
    }

    public static String numero(OrdemServico o) {
        return String.format("OS-%04d", o.getId());
    }

    private OrdemServico obter(Long id) {
        return ordemRepository.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Ordem de serviço não encontrada"));
    }
}
