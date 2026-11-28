package com.web.oficina.Repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.web.oficina.Model.Notificacao;

public interface NotificacaoRepository extends JpaRepository<Notificacao, Long> {

    List<Notificacao> findByUsuario_IdOrderByIdDesc(Long usuarioId);

    List<Notificacao> findByUsuario_IdAndLidaFalseOrderByIdDesc(Long usuarioId);

    List<Notificacao> findTop5ByUsuario_IdOrderByIdDesc(Long usuarioId);

    long countByUsuario_IdAndLidaFalse(Long usuarioId);

    @Modifying
    @Query("update Notificacao n set n.lida = true where n.usuario.id = :usuarioId and n.lida = false")
    int marcarTodasLidas(@Param("usuarioId") Long usuarioId);
}
