/*Este método verifica se existe agendamento no dia e horário */
package com.web.oficina.Repository;

import com.web.oficina.Model.Agendamento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public interface AgendamentoRepository
        extends JpaRepository<Agendamento, Long> {

    boolean existsByDataAgendamentoAndHorarioAndStatusNot(
            LocalDate dataAgendamento,
            LocalTime horario,
            String status
    );

    // ---- consultas acrescentadas pelos módulos de agenda, pagamento e dashboard ----

    List<Agendamento> findByCliente_IdOrderByDataAgendamentoDescHorarioDesc(Long clienteId);

    List<Agendamento> findAllByOrderByDataAgendamentoDescHorarioDesc();

    List<Agendamento> findTop5ByOrderByIdDesc();

    long countByDataAgendamentoAndHorarioAndStatusNot(
            LocalDate dataAgendamento, LocalTime horario, String status);

    long countByStatus(String status);

    @org.springframework.data.jpa.repository.Query(value = """
            select s.nome, count(*)
            from agendamento_servico ags
            join servico s on s.id = ags.servico_id
            join agendamento a on a.id = ags.agendamento_id
            where a.status <> 'CANCELADO'
            group by s.id, s.nome
            order by count(*) desc, s.nome asc
            limit 5
            """, nativeQuery = true)
    List<Object[]> servicosMaisProcurados();
}
