package com.web.oficina.Controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Model.Requisicoes.OrdemReq;
import com.web.oficina.Model.Requisicoes.StatusReq;
import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.OrdemServicoService;

/** Ordens de serviço. Escrita somente para administrador (regra no SegurancaConfig); leitura por perfil. */
@RestController
@RequestMapping("/ordens-servico")
public class OrdemServicoController {

    private final OrdemServicoService ordemService;
    private final AcessoService acesso;

    public OrdemServicoController(OrdemServicoService ordemService, AcessoService acesso) {
        this.ordemService = ordemService;
        this.acesso = acesso;
    }

    @GetMapping
    public List<Map<String, Object>> listar(Authentication authentication) {
        return ordemService.listar(acesso.usuario(authentication));
    }

    @GetMapping("/{id}")
    public Map<String, Object> buscar(@PathVariable Long id, Authentication authentication) {
        return ordemService.buscar(id, acesso.usuario(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> criar(@RequestBody OrdemReq req) {
        return ordemService.criar(req);
    }

    @PostMapping("/de-agendamento/{agendamentoId}")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> deAgendamento(@PathVariable Long agendamentoId) {
        return ordemService.criarDeAgendamento(agendamentoId);
    }

    @PutMapping("/{id}")
    public Map<String, Object> atualizar(@PathVariable Long id, @RequestBody OrdemReq req) {
        return ordemService.atualizar(id, req);
    }

    @PatchMapping("/{id}/status")
    public Map<String, Object> status(@PathVariable Long id, @RequestBody StatusReq req) {
        return ordemService.alterarStatus(id, req == null ? null : req.status());
    }
}
