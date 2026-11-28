package com.web.oficina.Integracao;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/* API EXTERNA DE NOTIFICAÇÃO - envio de e-mail transacional via Brevo 
Sem BREVO_API_KEY a notificação continua gravada no sistema (sino); só o e-mail deixa de ser enviado. */
@Component
public class EmailProvider {

    private static final Logger log = LoggerFactory.getLogger(EmailProvider.class);

    private final RestClient rest;
    private final String apiKey;
    private final String remetenteEmail;
    private final String remetenteNome;

    public EmailProvider(@Value("${pida.notificacao.brevo.api-key:}") String apiKey,
                         @Value("${pida.notificacao.brevo.remetente-email:}") String remetenteEmail,
                         @Value("${pida.notificacao.brevo.remetente-nome:Oficina Web}") String remetenteNome) {
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(5));
        fabrica.setReadTimeout(Duration.ofSeconds(15));
        this.rest = RestClient.builder().requestFactory(fabrica).baseUrl("https://api.brevo.com").build();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.remetenteEmail = remetenteEmail == null ? "" : remetenteEmail.trim();
        this.remetenteNome = remetenteNome;
    }

    public boolean ativo() {
        return !apiKey.isEmpty() && !remetenteEmail.isEmpty();
    }

    /** Envia em segundo plano; uma falha aqui nunca derruba a operação principal. */
    public void enviarEmSegundoPlano(String paraEmail, String paraNome, String assunto, String mensagem) {
        if (!ativo()) {
            log.info("[Notificação] e-mail externo desativado (sem BREVO_API_KEY) -> {}: {}", paraEmail, assunto);
            return;
        }
        Thread t = new Thread(() -> enviar(paraEmail, paraNome, assunto, mensagem), "envio-email");
        t.setDaemon(true);
        t.start();
    }

    private void enviar(String paraEmail, String paraNome, String assunto, String mensagem) {
        try {
            Map<String, Object> corpo = Map.of(
                    "sender", Map.of("name", remetenteNome, "email", remetenteEmail),
                    "to", List.of(Map.of("email", paraEmail, "name", paraNome)),
                    "subject", "[Oficina Web] " + assunto,
                    "htmlContent", html(assunto, mensagem));
            rest.post()
                    .uri("/v3/smtp/email")
                    .header("api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .body(corpo)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            log.warn("Falha ao enviar a notificação externa para {}: {}", paraEmail, e.getMessage());
        }
    }

    private String html(String titulo, String mensagem) {
        return "<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:auto\">"
                + "<h2 style=\"color:#1f4fd8\">Oficina Web</h2>"
                + "<h3>" + escapar(titulo) + "</h3>"
                + "<p>" + escapar(mensagem) + "</p>"
                + "<p style=\"color:#777;font-size:12px\">Seu carro sempre em boas mãos!</p></div>";
    }

    private String escapar(String texto) {
        return texto.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
