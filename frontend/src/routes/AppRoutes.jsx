import { BrowserRouter, Routes, Route, Navigate } from "react-router";

import { useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";

import Dashboard from "@/pages/Dashboard";
import Clientes from "@/pages/Clientes";
import Veiculos from "@/pages/Veiculos";
import Servicos from "@/pages/Servicos";
import Agendamentos from "@/pages/Agendamentos";
import OrdensServico from "@/pages/OrdensServico";
import Estoque from "@/pages/Estoque";
import Notificacoes from "@/pages/Notificacoes";
import Pagamentos from "@/pages/Pagamentos";
import PagamentoRetorno from "@/pages/PagamentoRetorno";
import Suporte from "@/pages/Suporte";
import Relatorios from "@/pages/Relatorios";
import Login from "@/pages/Login";
import Cadastro from "@/pages/Cadastro";

// Impede o acesso às páginas internas sem autenticação.
function RotaProtegida({ children }) {
  const { autenticado } = useAuth();

  if (!autenticado) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// Páginas exclusivas do administrador.
function SomenteAdmin({ children }) {
  const { isAdmin } = useAuth();

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Páginas públicas */}
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />

        {/* Páginas que exigem login */}
        <Route
          element={
            <RotaProtegida>
              <AppLayout />
            </RotaProtegida>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route
            path="/clientes"
            element={
              <SomenteAdmin>
                <Clientes />
              </SomenteAdmin>
            }
          />
          <Route path="/veiculos" element={<Veiculos />} />
          <Route path="/servicos" element={<Servicos />} />
          <Route path="/agendamentos" element={<Agendamentos />} />
          <Route path="/ordens-servico" element={<OrdensServico />} />
          <Route
            path="/estoque"
            element={
              <SomenteAdmin>
                <Estoque />
              </SomenteAdmin>
            }
          />
          <Route path="/pagamentos" element={<Pagamentos />} />
          <Route path="/pagamentos/retorno" element={<PagamentoRetorno />} />
          <Route path="/notificacoes" element={<Notificacoes />} />
          <Route path="/suporte" element={<Suporte />} />
          <Route
            path="/relatorios"
            element={
              <SomenteAdmin>
                <Relatorios />
              </SomenteAdmin>
            }
          />
        </Route>

        {/* Redirecionamentos */}
        <Route
          path="/"
          element={<Navigate to="/dashboard" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/dashboard" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}
