package com.web.oficina.Controller;

import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import com.web.oficina.Service.AcessoService;
import com.web.oficina.Service.DashboardService;

@RestController
public class DashboardController {

    private final DashboardService dashboardService;
    private final AcessoService acesso;

    public DashboardController(DashboardService dashboardService, AcessoService acesso) {
        this.dashboardService = dashboardService;
        this.acesso = acesso;
    }

    /** Administrador e cliente recebem dashboards diferentes. */
    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(Authentication authentication) {
        return dashboardService.dashboard(acesso.usuario(authentication));
    }

    /** Relatórios (administrador). */
    @GetMapping("/relatorios")
    public Map<String, Object> relatorios() {
        return dashboardService.relatorios();
    }
}
