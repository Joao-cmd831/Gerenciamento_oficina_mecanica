package com.web.oficina.Service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import com.web.oficina.Model.Usuario;
import com.web.oficina.Repository.UsuarioRepository;

/** Cria o administrador padrão quando o banco ainda não tem nenhum (pida.admin.email / pida.admin.senha). */
@Component
public class AdminInicial implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInicial.class);

    private final UsuarioRepository usuarioRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final String email;
    private final String senha;

    public AdminInicial(UsuarioRepository usuarioRepository, BCryptPasswordEncoder passwordEncoder,
                        @Value("${pida.admin.email:admin@pida.com}") String email,
                        @Value("${pida.admin.senha:admin123}") String senha) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.senha = senha;
    }

    @Override
    public void run(String... args) {
        if (!usuarioRepository.findByTipo(AcessoService.ADMINISTRADOR).isEmpty()) {
            return;
        }
        if (usuarioRepository.existsByEmail(email)) {
            log.warn("Não foi possível criar o administrador padrão: o e-mail {} já está em uso.", email);
            return;
        }
        Usuario admin = new Usuario();
        admin.setNome("Administrador");
        admin.setEmail(email);
        admin.setSenha(passwordEncoder.encode(senha));
        admin.setTipo(AcessoService.ADMINISTRADOR);
        usuarioRepository.save(admin);
        log.info("Administrador padrão criado: {}", email);
    }
}
