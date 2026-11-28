package com.web.oficina.Integracao;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/*Leitura segura de respostas JSON já convertidas em Map/List (sem depender de biblioteca JSON).*/
public final class Mapas {

    private Mapas() {
    }

    /** Percorre o caminho (ex.: "payer", "email") e devolve o valor ou null. */
    public static Object obter(Object raiz, String... caminho) {
        Object atual = raiz;
        for (String chave : caminho) {
            if (atual instanceof Map<?, ?> m) {
                atual = m.get(chave);
            } else {
                return null;
            }
        }
        return atual;
    }

    public static String texto(Object raiz, String... caminho) {
        Object v = obter(raiz, caminho);
        return v == null ? null : String.valueOf(v);
    }

    public static BigDecimal decimal(Object raiz, String... caminho) {
        String t = texto(raiz, caminho);
        try {
            return t == null ? BigDecimal.ZERO : new BigDecimal(t);
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }
    }

    public static int inteiro(Object raiz, int padrao, String... caminho) {
        String t = texto(raiz, caminho);
        try {
            return t == null ? padrao : (int) Double.parseDouble(t);
        } catch (NumberFormatException e) {
            return padrao;
        }
    }

    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> lista(Object raiz, String... caminho) {
        Object v = obter(raiz, caminho);
        return v instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
    }
}
