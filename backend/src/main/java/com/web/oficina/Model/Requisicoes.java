package com.web.oficina.Model;

import java.math.BigDecimal;
import java.util.List;

/** Corpos das requisições dos módulos novos (ordens de serviço, peças, pagamentos, chat...). */
public final class Requisicoes {

    private Requisicoes() {
    }

    public record ItemServicoReq(Long servicoId, Integer quantidade) {}

    public record ItemPecaReq(Long pecaId, Integer quantidade) {}

    public record OrdemReq(Long clienteId, Long veiculoId, Long agendamentoId,
                           List<ItemServicoReq> servicos, List<ItemPecaReq> pecas) {}

    public record StatusReq(String status) {}

    public record PecaReq(String nome, String descricao, BigDecimal preco, Integer quantidadeEstoque) {}

    public record AvaliacaoReq(Long ordemServicoId, Integer nota, String comentario) {}

    public record CheckoutReq(String tipo, Long referenciaId) {}

    public record SincronizarReq(String referencia, String paymentId) {}

    public record MensagemReq(Long clienteId, String mensagem) {}
}
