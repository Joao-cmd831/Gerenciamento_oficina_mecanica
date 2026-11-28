package com.web.oficina.Repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.web.oficina.Model.Avaliacao;

public interface AvaliacaoRepository extends JpaRepository<Avaliacao, Long> {

    Optional<Avaliacao> findByOrdemServico_Id(Long ordemServicoId);

    boolean existsByOrdemServico_Id(Long ordemServicoId);

    List<Avaliacao> findAllByOrderByIdDesc();

    @Query("select avg(a.nota) from Avaliacao a")
    Double mediaNotas();
}
