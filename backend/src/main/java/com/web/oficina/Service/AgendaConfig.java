package com.web.oficina.Service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Regras da agenda e do estoque, lidas do application.properties (pida.agenda.* e pida.estoque.*). */
@Component
public class AgendaConfig {

    private final LocalTime abertura;
    private final LocalTime fechamento;
    private final int intervaloMinutos;
    private final Set<Integer> dias = new HashSet<>();
    private final int vagasPorHorario;
    private final int estoqueMinimo;

    public AgendaConfig(
            @Value("${pida.agenda.abertura:08:00}") String abertura,
            @Value("${pida.agenda.fechamento:18:00}") String fechamento,
            @Value("${pida.agenda.intervalo-minutos:60}") int intervaloMinutos,
            @Value("${pida.agenda.dias:1,2,3,4,5,6}") String dias,
            @Value("${pida.agenda.vagas-por-horario:1}") int vagasPorHorario,
            @Value("${pida.estoque.minimo:5}") int estoqueMinimo) {
        this.abertura = LocalTime.parse(abertura.trim());
        this.fechamento = LocalTime.parse(fechamento.trim());
        this.intervaloMinutos = Math.max(intervaloMinutos, 5);
        for (String d : dias.split(",")) {
            if (!d.isBlank()) {
                this.dias.add(Integer.parseInt(d.trim()));
            }
        }
        this.vagasPorHorario = Math.max(vagasPorHorario, 1);
        this.estoqueMinimo = estoqueMinimo;
    }

    public boolean funcionaNo(LocalDate data) {
        return dias.contains(data.getDayOfWeek().getValue());
    }

    /** Horários de início de atendimento (ex.: 08:00, 09:00 ... 17:00). */
    public List<LocalTime> horarios() {
        List<LocalTime> lista = new ArrayList<>();
        LocalTime t = abertura;
        while (!t.plusMinutes(intervaloMinutos).isAfter(fechamento) && !t.isBefore(abertura)) {
            lista.add(t);
            t = t.plusMinutes(intervaloMinutos);
        }
        return lista;
    }

    public int getVagasPorHorario() {
        return vagasPorHorario;
    }

    public int getEstoqueMinimo() {
        return estoqueMinimo;
    }
}
