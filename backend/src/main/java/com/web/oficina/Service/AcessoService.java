package com.web.oficina.Service;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import com.web.oficina.Model.Cliente;
import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.ClienteRepository;

/** Utilitário para descobrir quem é o usuário autenticado e a qual cliente ele pertence. */
@Service
public class AcessoService {

    public static final String ADMINISTRADOR = "ADMINISTRADOR";
    public static final String CLIENTE = "CLIENTE";

    private final ClienteRepository clienteRepository;

    public AcessoService(ClienteRepository clienteRepository) {
        this.clienteRepository = clienteRepository;
    }

    public Usuario usuario(Authentication authentication) {
        return (Usuario) authentication.getPrincipal();
    }

    public boolean admin(Usuario usuario) {
        return ADMINISTRADOR.equals(usuario.getTipo());
    }

    /** Cadastro de cliente do usuário (erro 404 se ainda não existe). */
    public Cliente cliente(Usuario usuario) {
        return clienteRepository.findByUsuario_Id(usuario.getId())
                .orElseThrow(() -> new NaoEncontradoException("Cadastro de cliente não encontrado"));
    }

    public Long clienteId(Usuario usuario) {
        return cliente(usuario).getId();
    }
}
