package com.web.oficina.Model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Linha da tabela ordem_servico_servico (serviço + quantidade dentro de uma OS). */
@Embeddable
public class ItemServicoOs {

    @Column(name = "servico_id", nullable = false)
    private Long servicoId;

    @Column(name = "quantidade", nullable = false)
    private Integer quantidade;

    public ItemServicoOs() {
    }

    public ItemServicoOs(Long servicoId, Integer quantidade) {
        this.servicoId = servicoId;
        this.quantidade = quantidade;
    }

    public Long getServicoId() { return servicoId; }
    public void setServicoId(Long servicoId) { this.servicoId = servicoId; }

    public Integer getQuantidade() { return quantidade; }
    public void setQuantidade(Integer quantidade) { this.quantidade = quantidade; }
}
