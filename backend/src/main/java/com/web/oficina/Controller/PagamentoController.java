package com.web.oficina.Controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Model.Requisicoes.CheckoutReq;
import com.web.oficina.Model.Requisicoes.SincronizarReq;
import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.PagamentoService;

/** Pagamentos pelo Mercado Pago (checkout, confirmação, webhook, histórico e comprovante). */
@RestController
@RequestMapping("/pagamentos")
public class PagamentoController {

    private final PagamentoService pagamentoService;
    private final AcessoService acesso;

    public PagamentoController(PagamentoService pagamentoService, AcessoService acesso) {
        this.pagamentoService = pagamentoService;
        this.acesso = acesso;
    }

    @GetMapping("/pendentes")
    public List<Map<String, Object>> pendentes(Authentication authentication) {
        return pagamentoService.pendentes(acesso.usuario(authentication));
    }

    @PostMapping("/checkout")
    public Map<String, Object> checkout(@RequestBody CheckoutReq req, Authentication authentication) {
        return pagamentoService.checkout(req, acesso.usuario(authentication));
    }

    @PostMapping("/sincronizar")
    public Map<String, Object> sincronizar(@RequestBody SincronizarReq req, Authentication authentication) {
        return pagamentoService.sincronizar(req, acesso.usuario(authentication));
    }

    /** Público: chamado pelo Mercado Pago. Sempre confirma o pagamento consultando a API deles. */
    @RequestMapping(value = "/webhook", method = {RequestMethod.POST, RequestMethod.GET})
    public ResponseEntity<Map<String, Object>> webhook(
            @RequestBody(required = false) Map<String, Object> corpo,
            @RequestParam Map<String, String> params) {
        pagamentoService.webhook(corpo == null ? new LinkedHashMap<>() : corpo, params);
        return ResponseEntity.ok(Map.of("recebido", true));
    }

    @GetMapping
    public List<Map<String, Object>> listar(Authentication authentication) {
        return pagamentoService.listar(acesso.usuario(authentication));
    }

    @GetMapping("/resumo")
    public Map<String, Object> resumo() {
        return pagamentoService.resumo();
    }

    @GetMapping("/{id}/comprovante")
    public Map<String, Object> comprovante(@PathVariable Long id, Authentication authentication) {
        return pagamentoService.comprovante(id, acesso.usuario(authentication));
    }
}
