package com.web.oficina.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Integracao.EmailProvider;
import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.Notificacao;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.NotificacaoRepository;
import com.web.oficina.Repository.UsuarioRepository;

/**
 * Notificações: gravadas no sistema (sino) e enviadas também por e-mail pela API externa (Brevo),
 * em segundo plano e somente depois que a transação for confirmada.
 */
@Service
public class NotificacaoService {

    private final NotificacaoRepository notificacaoRepository;
    private final UsuarioRepository usuarioRepository;
    private final EmailProvider emailProvider;

    public NotificacaoService(NotificacaoRepository notificacaoRepository,
                              UsuarioRepository usuarioRepository,
                              EmailProvider emailProvider) {
        this.notificacaoRepository = notificacaoRepository;
        this.usuarioRepository = usuarioRepository;
        this.emailProvider = emailProvider;
    }

    // ---------------- criação ----------------

    @Transactional
    public void notificarUsuario(Usuario usuario, String titulo, String mensagem) {
        if (usuario == null) {
            return;
        }
        String t = limitar(titulo, 150);
        String m = limitar(mensagem, 500);

        Notificacao n = new Notificacao();
        n.setUsuario(usuario);
        n.setTitulo(t);
        n.setMensagem(m);
        n.setDataCriacao(LocalDateTime.now());
        n.setLida(false);
        notificacaoRepository.save(n);

        String email = usuario.getEmail();
        String nome = usuario.getNome();
        AposCommit.executar(() -> emailProvider.enviarEmSegundoPlano(email, nome, t, m));
    }

    @Transactional
    public void notificarCliente(Cliente cliente, String titulo, String mensagem) {
        if (cliente != null) {
            notificarUsuario(cliente.getUsuario(), titulo, mensagem);
        }
    }

    @Transactional
    public void notificarAdmins(String titulo, String mensagem) {
        for (Usuario admin : usuarioRepository.findByTipo(AcessoService.ADMINISTRADOR)) {
            notificarUsuario(admin, titulo, mensagem);
        }
    }

    // ---------------- consulta ----------------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listar(Usuario usuario, boolean apenasNaoLidas) {
        List<Notificacao> lista = apenasNaoLidas
                ? notificacaoRepository.findByUsuario_IdAndLidaFalseOrderByIdDesc(usuario.getId())
                : notificacaoRepository.findByUsuario_IdOrderByIdDesc(usuario.getId());
        return lista.stream().map(NotificacaoService::resposta).toList();
    }

    @Transactional(readOnly = true)
    public long contarNaoLidas(Usuario usuario) {
        return notificacaoRepository.countByUsuario_IdAndLidaFalse(usuario.getId());
    }

    @Transactional
    public Map<String, Object> marcarLida(Long id, Usuario usuario) {
        Notificacao n = doUsuario(id, usuario);
        n.setLida(true);
        return resposta(notificacaoRepository.save(n));
    }

    @Transactional
    public int marcarTodasLidas(Usuario usuario) {
        return notificacaoRepository.marcarTodasLidas(usuario.getId());
    }

    @Transactional
    public void excluir(Long id, Usuario usuario) {
        notificacaoRepository.delete(doUsuario(id, usuario));
    }

    private Notificacao doUsuario(Long id, Usuario usuario) {
        Notificacao n = notificacaoRepository.findById(id)
                .orElseThrow(() -> new NaoEncontradoException("Notificação não encontrada"));
        if (!n.getUsuario().getId().equals(usuario.getId())) {
            throw new AcessoNegadoException("Esta notificação não pertence à sua conta");
        }
        return n;
    }

    public static Map<String, Object> resposta(Notificacao n) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", n.getId());
        r.put("titulo", n.getTitulo());
        r.put("mensagem", n.getMensagem());
        r.put("dataCriacao", n.getDataCriacao().toString());
        r.put("lida", n.isLida());
        return r;
    }

    private String limitar(String texto, int max) {
        if (texto == null) {
            return "";
        }
        return texto.length() <= max ? texto : texto.substring(0, max - 1) + "…";
    }
}
