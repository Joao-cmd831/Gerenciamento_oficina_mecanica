package com.web.oficina.Controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.NotificacaoService;

@RestController
@RequestMapping("/notificacoes")
public class NotificacaoController {

    private final NotificacaoService notificacaoService;
    private final AcessoService acesso;

    public NotificacaoController(NotificacaoService notificacaoService, AcessoService acesso) {
        this.notificacaoService = notificacaoService;
        this.acesso = acesso;
    }

    @GetMapping
    public List<Map<String, Object>> listar(
            @RequestParam(defaultValue = "false") boolean apenasNaoLidas, Authentication authentication) {
        return notificacaoService.listar(acesso.usuario(authentication), apenasNaoLidas);
    }

    @GetMapping("/nao-lidas")
    public Map<String, Object> naoLidas(Authentication authentication) {
        return Map.of("quantidade", notificacaoService.contarNaoLidas(acesso.usuario(authentication)));
    }

    @PatchMapping("/lidas")
    public Map<String, Object> marcarTodasLidas(Authentication authentication) {
        return Map.of("atualizadas", notificacaoService.marcarTodasLidas(acesso.usuario(authentication)));
    }

    @PatchMapping("/{id}/lida")
    public Map<String, Object> marcarLida(@PathVariable Long id, Authentication authentication) {
        return notificacaoService.marcarLida(id, acesso.usuario(authentication));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id, Authentication authentication) {
        notificacaoService.excluir(id, acesso.usuario(authentication));
    }
}
