package com.web.oficina.Repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.web.oficina.Model.Peca;

public interface PecaRepository extends JpaRepository<Peca, Long> {

    List<Peca> findAllByOrderByNomeAsc();

    boolean existsByNomeIgnoreCase(String nome);

    long countByQuantidadeEstoqueLessThanEqual(Integer quantidade);

    @Query(value = "select count(*) from ordem_servico_peca where peca_id = :id", nativeQuery = true)
    Long contarUsos(@Param("id") Long id);
}
