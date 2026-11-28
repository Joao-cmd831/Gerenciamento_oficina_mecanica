package com.web.oficina.Controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Model.Requisicoes.MensagemReq;
import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.ChatService;

/** Chat cliente x oficina (REST; o frontend atualiza por polling usando o parâmetro "apos"). */
@RestController
@RequestMapping("/chat")
public class ChatController {

    private final ChatService chatService;
    private final AcessoService acesso;

    public ChatController(ChatService chatService, AcessoService acesso) {
        this.chatService = chatService;
        this.acesso = acesso;
    }

    @GetMapping("/conversas")
    public List<Map<String, Object>> conversas() {
        return chatService.conversas();
    }

    @GetMapping("/mensagens")
    public List<Map<String, Object>> mensagens(@RequestParam(required = false) Long clienteId,
                                               @RequestParam(required = false) Long apos,
                                               Authentication authentication) {
        return chatService.mensagens(acesso.usuario(authentication), clienteId, apos);
    }

    @PostMapping("/mensagens")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> enviar(@RequestBody MensagemReq req, Authentication authentication) {
        return chatService.enviar(acesso.usuario(authentication), req);
    }

    @GetMapping("/nao-lidas")
    public Map<String, Object> naoLidas(Authentication authentication) {
        return Map.of("quantidade", chatService.naoLidas(acesso.usuario(authentication)));
    }
}
