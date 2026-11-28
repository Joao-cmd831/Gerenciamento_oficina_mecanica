package com.web.oficina.Service;

/** O usuário autenticado não pode executar a operação (resposta 403). */
public class AcessoNegadoException extends RuntimeException {
    public AcessoNegadoException(String mensagem) {
        super(mensagem);
    }
}
