package com.web.oficina.Controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Model.Requisicoes.AvaliacaoReq;
import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.AvaliacaoService;

@RestController
@RequestMapping("/avaliacoes")
public class AvaliacaoController {

    private final AvaliacaoService avaliacaoService;
    private final AcessoService acesso;

    public AvaliacaoController(AvaliacaoService avaliacaoService, AcessoService acesso) {
        this.avaliacaoService = avaliacaoService;
        this.acesso = acesso;
    }

    /* Cliente avalia uma ordem de serviço concluída. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> avaliar(@RequestBody AvaliacaoReq req, Authentication authentication) {
        return avaliacaoService.avaliar(req, acesso.usuario(authentication));
    }

    /* Lista de avaliações (administrador) */
    @GetMapping
    public List<Map<String, Object>> listar() {
        return avaliacaoService.listar();
    }
}
