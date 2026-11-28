package com.web.oficina.Service;

/** Recurso inexistente (resposta 404). */
public class NaoEncontradoException extends RuntimeException {
    public NaoEncontradoException(String mensagem) {
        super(mensagem);
    }
}
