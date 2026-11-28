package com.web.oficina.Integracao;

import java.time.Duration;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import com.web.oficina.Service.NaoEncontradoException;
import com.web.oficina.Service.ServicoExternoException;

/* API EXTERNA DE PAGAMENTO - Mercado Pago (Checkout Pro) */
@Component
public class MercadoPagoClient {

    private static final Logger log = LoggerFactory.getLogger(MercadoPagoClient.class);
    private static final ParameterizedTypeReference<Map<String, Object>> MAPA = new ParameterizedTypeReference<>() {
    };

    private final RestClient rest;
    private final String accessToken;
    private final boolean sandbox;

    public MercadoPagoClient(@Value("${pida.mercadopago.access-token:}") String accessToken,
                             @Value("${pida.mercadopago.use-sandbox:true}") boolean sandbox) {
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(5));
        fabrica.setReadTimeout(Duration.ofSeconds(20));
        this.rest = RestClient.builder().requestFactory(fabrica).baseUrl("https://api.mercadopago.com").build();
        this.accessToken = accessToken == null ? "" : accessToken.trim();
        this.sandbox = sandbox;
    }

    public boolean usarSandbox() {
        return sandbox;
    }

    public boolean configurado() {
        return !accessToken.isEmpty();
    }

    /* Cria a preferência de pagamento (retorna id, init_point e sandbox_init_point) */
    public Map<String, Object> criarPreferencia(Map<String, Object> corpo) {
        exigirConfigurado();
        try {
            return rest.post()
                    .uri("/checkout/preferences")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(corpo)
                    .retrieve()
                    .body(MAPA);
        } catch (RestClientResponseException e) {
            log.error("Mercado Pago recusou a preferência ({}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new ServicoExternoException(
                    "Não foi possível iniciar o pagamento no Mercado Pago. Tente novamente em instantes.");
        } catch (RestClientException e) {
            log.error("Falha de comunicação com o Mercado Pago", e);
            throw new ServicoExternoException("Falha na comunicação com o Mercado Pago. Tente novamente em instantes.");
        }
    }

    /* Consulta um pagamento pelo id (fonte confiável do status - nunca confie só no redirecionamento) */
    public Map<String, Object> buscarPagamento(String paymentId) {
        exigirConfigurado();
        try {
            return rest.get()
                    .uri("/v1/payments/{id}", paymentId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(MAPA);
        } catch (RestClientResponseException e) {
            if (e.getStatusCode().value() == 404) {
                throw new NaoEncontradoException("Pagamento não encontrado no Mercado Pago.");
            }
            log.error("Erro ao consultar pagamento {} ({}): {}", paymentId, e.getStatusCode(), e.getResponseBodyAsString());
            throw new ServicoExternoException("Não foi possível consultar o pagamento no Mercado Pago.");
        } catch (RestClientException e) {
            log.error("Falha de comunicação com o Mercado Pago", e);
            throw new ServicoExternoException("Falha na comunicação com o Mercado Pago. Tente novamente em instantes.");
        }
    }

    /* Pagamentos de uma referência externa (ex.: "AG-3"), do mais recente para o mais antigo */
    public Map<String, Object> buscarPagamentosPorReferencia(String referencia) {
        exigirConfigurado();
        try {
            return rest.get()
                    .uri("/v1/payments/search?external_reference={ref}&sort=date_created&criteria=desc&limit=10",
                            referencia)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .retrieve()
                    .body(MAPA);
        } catch (RestClientResponseException e) {
            log.error("Erro ao buscar pagamentos de {} ({}): {}", referencia, e.getStatusCode(),
                    e.getResponseBodyAsString());
            throw new ServicoExternoException("Não foi possível consultar o pagamento no Mercado Pago.");
        } catch (RestClientException e) {
            log.error("Falha de comunicação com o Mercado Pago", e);
            throw new ServicoExternoException("Falha na comunicação com o Mercado Pago. Tente novamente em instantes.");
        }
    }

    private void exigirConfigurado() {
        if (accessToken.isEmpty()) {
            throw new IllegalArgumentException(
                    "Mercado Pago não configurado: informe o Access Token em pida.mercadopago.access-token (MP_ACCESS_TOKEN).");
        }
    }
}
