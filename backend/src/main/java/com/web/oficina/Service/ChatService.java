package com.web.oficina.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.MensagemChat;
import com.web.oficina.Model.Requisicoes.MensagemReq;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.ClienteRepository;
import com.web.oficina.Repository.MensagemChatRepository;

/** Chat entre o cliente e a oficina (REST; o frontend consulta por polling usando o parâmetro "apos"). */
@Service
public class ChatService {

    private final MensagemChatRepository mensagemRepository;
    private final ClienteRepository clienteRepository;
    private final AcessoService acesso;
    private final NotificacaoService notificacaoService;

    public ChatService(MensagemChatRepository mensagemRepository, ClienteRepository clienteRepository,
                       AcessoService acesso, NotificacaoService notificacaoService) {
        this.mensagemRepository = mensagemRepository;
        this.clienteRepository = clienteRepository;
        this.acesso = acesso;
        this.notificacaoService = notificacaoService;
    }

    /** Conversas (administrador): todos os clientes, com a última mensagem e as não lidas. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> conversas() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Cliente c : clienteRepository.findAll()) {
            Optional<MensagemChat> ultima = mensagemRepository.findFirstByCliente_IdOrderByIdDesc(c.getId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("clienteId", c.getId());
            m.put("clienteNome", c.getNome());
            m.put("ultimaMensagem", ultima.map(MensagemChat::getMensagem).orElse(null));
            m.put("ultimaData", ultima.map(u -> u.getDataEnvio().toString()).orElse(null));
            m.put("naoLidas", mensagemRepository
                    .countByCliente_IdAndRemetenteAndLidaFalse(c.getId(), AcessoService.CLIENTE));
            lista.add(m);
        }
        lista.sort(Comparator.comparing((Map<String, Object> m) -> (String) m.get("ultimaData"),
                Comparator.nullsLast(Comparator.reverseOrder())));
        return lista;
    }

    /** Mensagens da conversa; marca como lidas as mensagens enviadas pela outra parte. */
    @Transactional
    public List<Map<String, Object>> mensagens(Usuario usuario, Long clienteIdParam, Long apos) {
        boolean admin = acesso.admin(usuario);
        Long clienteId = admin ? exigirCliente(clienteIdParam) : acesso.clienteId(usuario);
        String outraParte = admin ? AcessoService.CLIENTE : AcessoService.ADMINISTRADOR;
        mensagemRepository.marcarLidas(clienteId, outraParte);

        List<MensagemChat> lista = apos == null
                ? mensagemRepository.findByCliente_IdOrderByIdAsc(clienteId)
                : mensagemRepository.findByCliente_IdAndIdGreaterThanOrderByIdAsc(clienteId, apos);
        return lista.stream().map(ChatService::resposta).toList();
    }

    @Transactional
    public Map<String, Object> enviar(Usuario usuario, MensagemReq req) {
        String texto = req == null || req.mensagem() == null ? "" : req.mensagem().trim();
        if (texto.isEmpty()) {
            throw new IllegalArgumentException("Digite uma mensagem");
        }
        if (texto.length() > 2000) {
            throw new IllegalArgumentException("A mensagem deve ter no máximo 2000 caracteres");
        }
        boolean admin = acesso.admin(usuario);
        Cliente cliente = admin
                ? clienteRepository.findById(exigirCliente(req.clienteId()))
                        .orElseThrow(() -> new NaoEncontradoException("Cliente não encontrado"))
                : acesso.cliente(usuario);
        String remetente = admin ? AcessoService.ADMINISTRADOR : AcessoService.CLIENTE;

        // só avisa se o destinatário ainda não tinha mensagens pendentes desta conversa
        boolean jaHaviaPendente = mensagemRepository
                .countByCliente_IdAndRemetenteAndLidaFalse(cliente.getId(), remetente) > 0;

        MensagemChat m = new MensagemChat();
        m.setCliente(cliente);
        m.setRemetente(remetente);
        m.setMensagem(texto);
        m.setDataEnvio(LocalDateTime.now(AgendaService.ZONA));
        m.setLida(false);
        m = mensagemRepository.save(m);

        if (!jaHaviaPendente) {
            String previa = texto.length() > 80 ? texto.substring(0, 79) + "…" : texto;
            if (admin) {
                notificacaoService.notificarCliente(cliente, "Nova mensagem da oficina", previa);
            } else {
                notificacaoService.notificarAdmins("Nova mensagem de " + cliente.getNome(), previa);
            }
        }
        return resposta(m);
    }

    @Transactional(readOnly = true)
    public long naoLidas(Usuario usuario) {
        if (acesso.admin(usuario)) {
            return mensagemRepository.countByRemetenteAndLidaFalse(AcessoService.CLIENTE);
        }
        Optional<Cliente> cliente = clienteRepository.findByUsuario_Id(usuario.getId());
        return cliente.map(c -> mensagemRepository
                .countByCliente_IdAndRemetenteAndLidaFalse(c.getId(), AcessoService.ADMINISTRADOR)).orElse(0L);
    }

    private Long exigirCliente(Long clienteId) {
        if (clienteId == null) {
            throw new IllegalArgumentException("Informe o cliente da conversa");
        }
        return clienteId;
    }

    private static Map<String, Object> resposta(MensagemChat m) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", m.getId());
        r.put("mensagem", m.getMensagem());
        r.put("dataEnvio", m.getDataEnvio().toString());
        r.put("remetente", m.getRemetente());
        r.put("lida", m.isLida());
        r.put("clienteId", m.getCliente().getId());
        return r;
    }
}
