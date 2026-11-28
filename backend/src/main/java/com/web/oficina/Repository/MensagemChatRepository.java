package com.web.oficina.Repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.web.oficina.Model.MensagemChat;

public interface MensagemChatRepository extends JpaRepository<MensagemChat, Long> {

    List<MensagemChat> findByCliente_IdOrderByIdAsc(Long clienteId);

    List<MensagemChat> findByCliente_IdAndIdGreaterThanOrderByIdAsc(Long clienteId, Long id);

    Optional<MensagemChat> findFirstByCliente_IdOrderByIdDesc(Long clienteId);

    long countByCliente_IdAndRemetenteAndLidaFalse(Long clienteId, String remetente);

    long countByRemetenteAndLidaFalse(String remetente);

    @Modifying
    @Query("update MensagemChat m set m.lida = true where m.cliente.id = :clienteId and m.remetente = :remetente and m.lida = false")
    int marcarLidas(@Param("clienteId") Long clienteId, @Param("remetente") String remetente);
}
