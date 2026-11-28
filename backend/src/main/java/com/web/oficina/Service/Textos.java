package com.web.oficina.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import com.web.oficina.Model.Veiculo;

/* Formatações usadas nas respostas e nas mensagens de notificação */
public final class Textos {

    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    private Textos() {
    }

    public static String veiculo(Veiculo v) {
        if (v == null) {
            return "";
        }
        return v.getMarca() + " " + v.getModelo() + " - " + v.getPlaca();
    }

    public static String hora(LocalTime t) {
        return t == null ? null : t.format(HORA);
    }

    public static BigDecimal dinheiro(BigDecimal v) {
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }

    public static String moeda(BigDecimal v) {
        return NumberFormat.getCurrencyInstance(Locale.forLanguageTag("pt-BR")).format(dinheiro(v));
    }
}
