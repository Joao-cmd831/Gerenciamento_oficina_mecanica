import { useCallback, useEffect, useRef, useState } from "react";
import { erroMsg } from "@/lib/format";

// Carrega dados de uma função assíncrona. recarregar() refaz a consulta.
export function useCarregar(funcao, inicial = null, intervaloMs = 0) {
  const [dados, setDados] = useState(inicial);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const ref = useRef(funcao);
  ref.current = funcao;

  const recarregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    try {
      const r = await ref.current();
      setDados(r);
      setErro("");
    } catch (e) {
      setErro(erroMsg(e, "Não foi possível carregar os dados."));
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  useEffect(() => {
    if (!intervaloMs) return undefined;
    const t = setInterval(() => recarregar(true), intervaloMs);
    return () => clearInterval(t);
  }, [intervaloMs, recarregar]);

  return { dados, setDados, carregando, erro, recarregar };
}
