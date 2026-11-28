package com.web.oficina.Service;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Peca;
import com.web.oficina.Model.Requisicoes.PecaReq;
import com.web.oficina.Repository.PecaRepository;

/* Estoque de peças (RF - controle de estoque) */
@Service
public class PecaService {

    private final PecaRepository pecaRepository;
    private final AgendaConfig config;

    public PecaService(PecaRepository pecaRepository, AgendaConfig config) {
        this.pecaRepository = pecaRepository;
        this.config = config;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar() {
        return pecaRepository.findAllByOrderByNomeAsc().stream().map(this::resposta).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> buscar(Long id) {
        return resposta(obter(id));
    }

    @Transactional
    public Map<String, Object> criar(PecaReq req) {
        validar(req);
        String nome = req.nome().trim();
        if (pecaRepository.existsByNomeIgnoreCase(nome)) {
            throw new ConflitoException("Já existe uma peça com este nome");
        }
        Peca p = new Peca();
        preencher(p, req);
        return resposta(pecaRepository.save(p));
    }

    @Transactional
    public Map<String, Object> atualizar(Long id, PecaReq req) {
        validar(req);
        Peca p = obter(id);
        String nome = req.nome().trim();
        if (!p.getNome().equalsIgnoreCase(nome) && pecaRepository.existsByNomeIgnoreCase(nome)) {
            throw new ConflitoException("Já existe uma peça com este nome");
        }
        preencher(p, req);
        return resposta(pecaRepository.save(p));
    }

    @Transactional
    public void excluir(Long id) {
        Peca p = obter(id);
        Long usos = pecaRepository.contarUsos(id);
        if (usos != null && usos > 0) {
            throw new ConflitoException("Não foi possível excluir: a peça já foi usada em ordens de serviço");
        }
        pecaRepository.delete(p);
    }

    public Map<String, Object> resposta(Peca p) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", p.getId());
        r.put("nome", p.getNome());
        r.put("descricao", p.getDescricao() == null ? "" : p.getDescricao());
        r.put("preco", p.getPreco());
        r.put("quantidadeEstoque", p.getQuantidadeEstoque());
        r.put("estoqueBaixo", p.getQuantidadeEstoque() <= config.getEstoqueMinimo());
        return r;
    }

    private Peca obter(Long id) {
        return pecaRepository.findById(id).orElseThrow(() -> new NaoEncontradoException("Peça não encontrada"));
    }

    private void validar(PecaReq req) {
        if (req == null || req.nome() == null || req.nome().isBlank()) {
            throw new IllegalArgumentException("O nome da peça é obrigatório");
        }
        if (req.nome().trim().length() > 100) {
            throw new IllegalArgumentException("O nome da peça deve ter no máximo 100 caracteres");
        }
        if (req.preco() == null || req.preco().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("O preço deve ser maior que zero");
        }
        if (req.quantidadeEstoque() == null || req.quantidadeEstoque() < 0) {
            throw new IllegalArgumentException("A quantidade em estoque não pode ser negativa");
        }
        if (req.descricao() != null && req.descricao().length() > 255) {
            throw new IllegalArgumentException("A descrição deve ter no máximo 255 caracteres");
        }
    }

    private void preencher(Peca p, PecaReq req) {
        p.setNome(req.nome().trim());
        p.setDescricao(req.descricao() == null || req.descricao().isBlank() ? null : req.descricao().trim());
        p.setPreco(Textos.dinheiro(req.preco()));
        p.setQuantidadeEstoque(req.quantidadeEstoque());
    }
}
