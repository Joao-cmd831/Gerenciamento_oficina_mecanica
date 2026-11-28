package com.web.oficina.Model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Linha da tabela ordem_servico_peca (peça + quantidade dentro de uma OS). */
@Embeddable
public class ItemPecaOs {

    @Column(name = "peca_id", nullable = false)
    private Long pecaId;

    @Column(name = "quantidade", nullable = false)
    private Integer quantidade;

    public ItemPecaOs() {
    }

    public ItemPecaOs(Long pecaId, Integer quantidade) {
        this.pecaId = pecaId;
        this.quantidade = quantidade;
    }

    public Long getPecaId() { return pecaId; }
    public void setPecaId(Long pecaId) { this.pecaId = pecaId; }

    public Integer getQuantidade() { return quantidade; }
    public void setQuantidade(Integer quantidade) { this.quantidade = quantidade; }
}
