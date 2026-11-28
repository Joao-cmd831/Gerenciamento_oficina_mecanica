package com.web.oficina.Service;

/** Operação em conflito com o estado atual dos dados (resposta 409). */
public class ConflitoException extends RuntimeException {
    public ConflitoException(String mensagem) {
        super(mensagem);
    }
}
