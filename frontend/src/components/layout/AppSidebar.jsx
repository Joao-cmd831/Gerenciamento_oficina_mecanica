import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";

import {
  LayoutDashboard,
  Users,
  CarFront,
  Wrench,
  CalendarDays,
  ClipboardList,
  Package,
  Bell,
  CreditCard,
  MessageCircle,
  BarChart3,
  LogOut,
  UserRound,
} from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import api from "@/services/api";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const menuAdmin = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Clientes", url: "/clientes", icon: Users },
  { title: "Veículos", url: "/veiculos", icon: CarFront },
  { title: "Serviços", url: "/servicos", icon: Wrench },
  { title: "Agendamentos", url: "/agendamentos", icon: CalendarDays },
  { title: "Ordens de Serviço", url: "/ordens-servico", icon: ClipboardList },
  { title: "Estoque", url: "/estoque", icon: Package },
  { title: "Pagamentos", url: "/pagamentos", icon: CreditCard },
  { title: "Notificações", url: "/notificacoes", icon: Bell, badge: "notif" },
  { title: "Suporte", url: "/suporte", icon: MessageCircle, badge: "chat" },
  { title: "Relatórios", url: "/relatorios", icon: BarChart3 },
];

const menuCliente = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Meus Veículos", url: "/veiculos", icon: CarFront },
  { title: "Serviços", url: "/servicos", icon: Wrench },
  { title: "Agendamentos", url: "/agendamentos", icon: CalendarDays },
  { title: "Ordens de Serviço", url: "/ordens-servico", icon: ClipboardList },
  { title: "Pagamentos", url: "/pagamentos", icon: CreditCard },
  { title: "Notificações", url: "/notificacoes", icon: Bell, badge: "notif" },
  { title: "Suporte", url: "/suporte", icon: MessageCircle, badge: "chat" },
];

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  const { usuario, logout, isAdmin } = useAuth();

  const [naoLidas, setNaoLidas] = useState({ notif: 0, chat: 0 });

  // Contadores de não lidas (atualiza a cada 20 s e quando troca de página).
  useEffect(() => {
    let ativo = true;

    async function buscar() {
      try {
        const [n, c] = await Promise.all([
          api.get("/notificacoes/nao-lidas"),
          api.get("/chat/nao-lidas"),
        ]);
        if (ativo) {
          setNaoLidas({
            notif: n.data?.quantidade ?? 0,
            chat: c.data?.quantidade ?? 0,
          });
        }
      } catch {
        // contadores são opcionais
      }
    }

    buscar();
    const t = setInterval(buscar, 20000);
    return () => {
      ativo = false;
      clearInterval(t);
    };
  }, [location.pathname]);

  const menuItems = isAdmin ? menuAdmin : menuCliente;

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[0_0_18px_-2px] shadow-primary/60">
            <Wrench className="size-4" />
          </div>

          <span className="font-bold text-lg whitespace-nowrap group-data-[collapsible=icon]:hidden">
            Oficina Web
          </span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            Menu principal
          </SidebarGroupLabel>

          <SidebarMenu>
            {menuItems.map((item) => {
              const Icon = item.icon;
              const qtd = item.badge ? naoLidas[item.badge] : 0;
              const ativo =
                location.pathname === item.url ||
                location.pathname.startsWith(item.url + "/");

              return (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    render={<NavLink to={item.url} />}
                    isActive={ativo}
                    tooltip={item.title}
                    className="data-active:bg-primary data-active:text-primary-foreground data-active:shadow-[0_0_16px_-4px] data-active:shadow-primary/70 data-active:hover:bg-primary data-active:hover:text-primary-foreground"
                  >
                    <Icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>

                  {qtd > 0 && (
                    <SidebarMenuBadge className="bg-primary/20 text-primary">
                      {qtd > 99 ? "99+" : qtd}
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <div className="border-t p-3 space-y-3">
          <div className="flex items-center gap-2 overflow-hidden">
            <UserRound className="size-5 shrink-0" />

            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-medium truncate">
                {usuario?.nome || "Usuário"}
              </p>

              <p className="text-xs text-muted-foreground">
                {isAdmin ? "Administrador" : "Cliente"}
              </p>
            </div>
          </div>

          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleLogout}
                tooltip="Sair"
              >
                <LogOut />
                <span>Sair</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>

          <div className="px-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
            Sistema de gerenciamento
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
