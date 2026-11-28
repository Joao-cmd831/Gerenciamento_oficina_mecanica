package com.web.oficina.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Avaliacao;
import com.web.oficina.Model.OrdemServico;
import com.web.oficina.Model.Requisicoes.AvaliacaoReq;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.AvaliacaoRepository;
import com.web.oficina.Repository.OrdemServicoRepository;

/** Avaliação do atendimento pelo cliente (uma por ordem de serviço concluída). */
@Service
public class AvaliacaoService {

    private final AvaliacaoRepository avaliacaoRepository;
    private final OrdemServicoRepository ordemRepository;
    private final AcessoService acesso;
    private final NotificacaoService notificacaoService;

    public AvaliacaoService(AvaliacaoRepository avaliacaoRepository, OrdemServicoRepository ordemRepository,
                            AcessoService acesso, NotificacaoService notificacaoService) {
        this.avaliacaoRepository = avaliacaoRepository;
        this.ordemRepository = ordemRepository;
        this.acesso = acesso;
        this.notificacaoService = notificacaoService;
    }

    @Transactional
    public Map<String, Object> avaliar(AvaliacaoReq req, Usuario usuario) {
        if (req == null || req.ordemServicoId() == null) {
            throw new IllegalArgumentException("Informe a ordem de serviço");
        }
        if (req.nota() == null || req.nota() < 1 || req.nota() > 5) {
            throw new IllegalArgumentException("A nota deve ser de 1 a 5");
        }
        String comentario = req.comentario() == null || req.comentario().isBlank() ? null : req.comentario().trim();
        if (comentario != null && comentario.length() > 500) {
            throw new IllegalArgumentException("O comentário deve ter no máximo 500 caracteres");
        }
        OrdemServico o = ordemRepository.findById(req.ordemServicoId())
                .orElseThrow(() -> new NaoEncontradoException("Ordem de serviço não encontrada"));
        Long clienteId = acesso.clienteId(usuario);
        if (!o.getCliente().getId().equals(clienteId)) {
            throw new AcessoNegadoException("Esta ordem de serviço não pertence ao seu cadastro");
        }
        if (!"CONCLUIDA".equals(o.getStatus())) {
            throw new IllegalArgumentException("Só é possível avaliar ordens de serviço concluídas");
        }
        if (avaliacaoRepository.existsByOrdemServico_Id(o.getId())) {
            throw new ConflitoException("Esta ordem de serviço já foi avaliada");
        }
        Avaliacao a = new Avaliacao();
        a.setCliente(o.getCliente());
        a.setOrdemServico(o);
        a.setNota(req.nota());
        a.setComentario(comentario);
        a.setDataAvaliacao(LocalDateTime.now(AgendaService.ZONA));
        a = avaliacaoRepository.save(a);

        notificacaoService.notificarAdmins("Nova avaliação",
                o.getCliente().getNome() + " avaliou a ordem " + OrdemServicoService.numero(o)
                        + " com nota " + a.getNota() + "/5.");
        return resposta(a);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Avaliacao a : avaliacaoRepository.findAllByOrderByIdDesc()) {
            lista.add(resposta(a));
        }
        return lista;
    }

    private Map<String, Object> resposta(Avaliacao a) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", a.getId());
        r.put("nota", a.getNota());
        r.put("comentario", a.getComentario());
        r.put("dataAvaliacao", a.getDataAvaliacao().toString());
        r.put("clienteNome", a.getCliente().getNome());
        r.put("ordemServicoId", a.getOrdemServico().getId());
        r.put("numeroOs", OrdemServicoService.numero(a.getOrdemServico()));
        return r;
    }
}
