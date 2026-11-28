package com.web.oficina.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.web.oficina.Model.Pagamento;

public interface PagamentoRepository extends JpaRepository<Pagamento, Long> {

    Optional<Pagamento> findByMpPaymentId(String mpPaymentId);

    List<Pagamento> findAllByOrderByDataPagamentoDescIdDesc();

    @Query("""
            select p from Pagamento p
            left join p.agendamento a
            left join p.ordemServico o
            where a.cliente.id = :clienteId or o.cliente.id = :clienteId
            order by p.dataPagamento desc, p.id desc
            """)
    List<Pagamento> findDoCliente(@Param("clienteId") Long clienteId);

    @Query("select sum(p.valor) from Pagamento p where p.agendamento.id = :id and p.status = 'APROVADO'")
    BigDecimal somaDoAgendamento(@Param("id") Long id);

    @Query("select sum(p.valor) from Pagamento p where p.ordemServico.id = :id and p.status = 'APROVADO'")
    BigDecimal somaDaOrdem(@Param("id") Long id);

    @Query("select sum(p.valor) from Pagamento p where p.status = 'APROVADO'")
    BigDecimal somaTotal();

    @Query("select count(p) from Pagamento p where p.status = 'APROVADO'")
    long contarAprovados();

    @Query("select p from Pagamento p where p.status = 'APROVADO' and p.dataPagamento >= :desde")
    List<Pagamento> aprovadosDesde(@Param("desde") LocalDateTime desde);
}
