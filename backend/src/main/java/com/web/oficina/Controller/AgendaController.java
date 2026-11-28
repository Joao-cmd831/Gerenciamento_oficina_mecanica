package com.web.oficina.Controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import com.web.oficina.Model.Requisicoes.StatusReq;
import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.AgendaService;

/* Rotas complementares de agendamento (listagem rica, disponibilidade e status) */
@RestController
@RequestMapping("/agendamentos")
public class AgendaController {

    private final AgendaService agendaService;
    private final AcessoService acesso;

    public AgendaController(AgendaService agendaService, AcessoService acesso) {
        this.agendaService = agendaService;
        this.acesso = acesso;
    }

    /* Agendamentos do cliente logado */
    @GetMapping("/meus")
    public List<Map<String, Object>> meus(Authentication authentication) {
        return agendaService.meus(acesso.clienteId(acesso.usuario(authentication)));
    }

    /* Todos os agendamentos (administrador) */
    @GetMapping("/detalhado")
    public List<Map<String, Object>> detalhado() {
        return agendaService.todos();
    }

    @GetMapping("/disponibilidade")
    public Map<String, Object> disponibilidade(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate data) {
        return agendaService.disponibilidade(data);
    }

    /* Confirmar, concluir ou cancelar (administrador) */
    @PatchMapping("/{id}/status")
    public Map<String, Object> status(@PathVariable Long id, @RequestBody StatusReq req) {
        return agendaService.alterarStatus(id, req == null ? null : req.status());
    }
}
