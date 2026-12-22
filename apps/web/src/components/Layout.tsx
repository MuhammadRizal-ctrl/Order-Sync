import { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Plug,
  ShieldAlert,
  BarChart3,
} from "lucide-react";
import { api, getToken, setToken } from "../api";
import { roleLabel } from "../labels";
import { User } from "../types";

const UserContext = createContext<User | null>(null);

export function useUser() {
  return useContext(UserContext);
}

const workspace = [
  ["/", "Ringkasan", LayoutDashboard],
  ["/orders", "Order", ClipboardList],
  ["/stock", "Inventori", Boxes],
  ["/issues", "Masalah", ShieldAlert],
  ["/reports", "Laporan", BarChart3],
] as const;

const system = [
  ["/integrasi", "Integrasi Marketplace", Plug],
  ["/aktivitas", "Jejak Aktivitas", Activity],
] as const;

export function Layout() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!getToken()) return;
    api<User>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  return (
    <UserContext.Provider value={user}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <strong>Order Sync</strong>
            <span>Konsol operasi</span>
          </div>
          <div className="nav-group">
            <div className="nav-label">WORKSPACE</div>
            {workspace.map(([href, label, Icon]) => (
              <NavLink key={href} to={href} end={href === "/"} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </div>
          <div className="nav-group">
            <div className="nav-label">SISTEM</div>
            {system.map(([href, label, Icon]) => (
              <NavLink key={href} to={href} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
                <Icon />
                {label}
              </NavLink>
            ))}
          </div>
          <div className="sidebar-foot">
            <div className="who">{user?.name ?? "Memuat akun"}</div>
            <div className="role">{user ? (roleLabel[user.role] ?? user.role) : ""}</div>
            <button
              className="btn ghost"
              style={{ marginTop: 10, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
              onClick={() => {
                setToken(null);
                navigate("/login");
              }}
            >
              <LogOut size={14} />
              Keluar
            </button>
          </div>
        </aside>
        <main className="main">
          <Outlet />
        </main>
      </div>
    </UserContext.Provider>
  );
}
