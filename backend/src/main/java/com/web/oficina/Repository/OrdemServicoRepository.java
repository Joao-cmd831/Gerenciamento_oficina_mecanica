package com.web.oficina.Repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.oficina.Model.OrdemServico;

public interface OrdemServicoRepository extends JpaRepository<OrdemServico, Long> {

    List<OrdemServico> findAllByOrderByIdDesc();

    List<OrdemServico> findByCliente_IdOrderByIdDesc(Long clienteId);

    List<OrdemServico> findTop5ByCliente_IdOrderByIdDesc(Long clienteId);

    Optional<OrdemServico> findFirstByAgendamento_IdAndStatusNotOrderByIdDesc(Long agendamentoId, String status);

    long countByStatus(String status);
}
