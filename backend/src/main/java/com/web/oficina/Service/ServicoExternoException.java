package com.web.oficina.Service;

/** Falha em uma API externa (Mercado Pago, e-mail...) (resposta 502). */
public class ServicoExternoException extends RuntimeException {
    public ServicoExternoException(String mensagem) {
        super(mensagem);
    }
}
