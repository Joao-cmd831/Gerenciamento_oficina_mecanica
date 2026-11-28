import { createContext, useContext, useEffect, useState } from "react";
import api from "@/services/api";

const AuthContext = createContext(null);

function guardarSessao(dados) {
  localStorage.setItem("token", dados.token);

  const usuarioLogado = {
    id: dados.id,
    nome: dados.nome,
    email: dados.email,
    tipo: dados.tipo,
  };

  localStorage.setItem("usuario", JSON.stringify(usuarioLogado));
  return usuarioLogado;
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const usuarioSalvo = localStorage.getItem("usuario");

    return usuarioSalvo ? JSON.parse(usuarioSalvo) : null;
  });

  const [clienteId, setClienteId] = useState(null);

  // Cliente logado: descobre o cadastro de cliente ligado à conta.
  useEffect(() => {
    let ativo = true;
    if (usuario?.tipo === "CLIENTE") {
      api
        .get("/me/cliente")
        .then((r) => ativo && setClienteId(r.data.id))
        .catch(() => ativo && setClienteId(null));
    } else {
      setClienteId(null);
    }
    return () => {
      ativo = false;
    };
  }, [usuario?.id, usuario?.tipo]);

  async function login(email, senha) {
    const resposta = await api.post("/auth/login", {
      email,
      senha,
    });

    const usuarioLogado = guardarSessao(resposta.data);

    setUsuario(usuarioLogado);

    return usuarioLogado;
  }

  // Cadastro completo: usuário + login + cadastro de cliente.
  async function registrar({ nome, email, senha, cpf, telefone, endereco }) {
    let usuarioNovo = true;
    let erroEmail = null;
    try {
      await api.post("/usuarios", { nome, email, senha, tipo: "CLIENTE" });
    } catch (e) {
      // e-mail já existe: pode ser um cadastro que parou antes de criar o cliente
      if (e.response?.status !== 409) throw e;
      usuarioNovo = false;
      erroEmail = e;
    }

    let resposta;
    try {
      resposta = await api.post("/auth/login", { email, senha });
    } catch (e) {
      throw erroEmail || e;
    }
    guardarSessao(resposta.data);

    if (!usuarioNovo) {
      let jaTemCliente = true;
      try {
        await api.get("/me/cliente");
      } catch (e) {
        if (e.response?.status === 404) jaTemCliente = false;
      }
      if (jaTemCliente) {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");
        throw erroEmail;
      }
    }

    try {
      await api.post("/clientes", { nome, cpf, telefone, endereco });
    } catch (e) {
      // desfaz a sessão para o usuário poder tentar novamente com outro CPF
      localStorage.removeItem("token");
      localStorage.removeItem("usuario");
      throw e;
    }

    const usuarioLogado = {
      id: resposta.data.id,
      nome: resposta.data.nome,
      email: resposta.data.email,
      tipo: resposta.data.tipo,
    };
    setUsuario(usuarioLogado);
    return usuarioLogado;
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");

    setUsuario(null);
    setClienteId(null);
  }

  return (
    <AuthContext.Provider
      value={{
        usuario,
        clienteId,
        isAdmin: usuario?.tipo === "ADMINISTRADOR",
        login,
        registrar,
        logout,
        autenticado: !!usuario,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
