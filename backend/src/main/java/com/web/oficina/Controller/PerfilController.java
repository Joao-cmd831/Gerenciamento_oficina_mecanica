package com.web.oficina.Controller;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.web.oficina.Model.Cliente;
import com.web.oficina.Service.AcessoService;

@RestController
@RequestMapping("/me")
public class PerfilController {

    private final AcessoService acesso;

    public PerfilController(AcessoService acesso) {
        this.acesso = acesso;
    }

    /** Cadastro de cliente do usuário logado (404 se ainda não existe). */
    @GetMapping("/cliente")
    @Transactional(readOnly = true)
    public Map<String, Object> meuCliente(Authentication authentication) {
        Cliente c = acesso.cliente(acesso.usuario(authentication));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("id", c.getId());
        r.put("nome", c.getNome());
        r.put("cpf", c.getCpf());
        r.put("telefone", c.getTelefone() == null ? "" : c.getTelefone());
        r.put("endereco", c.getEndereco() == null ? "" : c.getEndereco());
        r.put("usuarioId", c.getUsuario().getId());
        return r;
    }
}
