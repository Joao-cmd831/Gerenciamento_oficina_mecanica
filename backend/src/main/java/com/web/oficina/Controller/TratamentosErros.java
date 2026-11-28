package com.web.oficina.Controller;

import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.web.oficina.Service.AcessoNegadoException;
import com.web.oficina.Service.ConflitoException;
import com.web.oficina.Service.NaoEncontradoException;
import com.web.oficina.Service.ServicoExternoException;

@RestControllerAdvice
public class TratamentosErros {

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> tratarViolacaoDeIntegridade(
            DataIntegrityViolationException erro) {

        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of(
                        "erro",
                        "Conflito com os dados existentes no banco"
                ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> tratarDadosInvalidos(
            MethodArgumentNotValidException erro) {

        String mensagem = erro.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(error -> error.getDefaultMessage())
                .findFirst()
                .orElse("Dados inválidos");

        return ResponseEntity.badRequest()
                .body(Map.of("erro", mensagem));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> tratarArgumentoInvalido(
            IllegalArgumentException erro) {

        String mensagem = erro.getMessage() != null
                ? erro.getMessage()
                : "Dados inválidos";

        HttpStatus status = mensagem.contains("não encontrado")
                ? HttpStatus.NOT_FOUND
                : HttpStatus.BAD_REQUEST;

        return ResponseEntity.status(status)
                .body(Map.of("erro", mensagem));
    }

    // ---- tratamentos acrescentados pelos novos modulos ----

    @ExceptionHandler(NaoEncontradoException.class)
    public ResponseEntity<Map<String, String>> tratarNaoEncontrado(NaoEncontradoException erro) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("erro", erro.getMessage()));
    }

    @ExceptionHandler(ConflitoException.class)
    public ResponseEntity<Map<String, String>> tratarConflito(ConflitoException erro) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("erro", erro.getMessage()));
    }

    @ExceptionHandler(AcessoNegadoException.class)
    public ResponseEntity<Map<String, String>> tratarAcessoNegado(AcessoNegadoException erro) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("erro", erro.getMessage()));
    }

    @ExceptionHandler(ServicoExternoException.class)
    public ResponseEntity<Map<String, String>> tratarServicoExterno(ServicoExternoException erro) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of("erro", erro.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> tratarCorpoInvalido(HttpMessageNotReadableException erro) {
        return ResponseEntity.badRequest()
                .body(Map.of("erro", "Corpo da requisição inválido"));
    }
}
