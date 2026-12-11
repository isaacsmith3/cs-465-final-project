import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Link, Navigate, useNavigate } from "react-router-dom";
import "./styles.css";
import { clearSession, getUser } from "./api";
import { Catalog } from "./pages/Catalog";
import { ProductDetail } from "./pages/ProductDetail";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { Account } from "./pages/Account";
import { NewReturn } from "./pages/NewReturn";
import { OrderStatus } from "./pages/OrderStatus";
import { AdminReturns } from "./pages/AdminReturns";
import { AdminReport } from "./pages/AdminReport";
import { Chat } from "./pages/Chat";

function Nav() {
  const user = getUser();
  const navigate = useNavigate();
  return (
    <header className="topnav">
      <span className="brand">BYU Store Returns</span>
      <Link to="/">Catalog</Link>
      <Link to="/order-status">Order Status</Link>
      {user && <Link to="/account">Account</Link>}
      {user && <Link to="/returns/new">New Return</Link>}
      {user && <Link to="/chat">Cosmo</Link>}
      {user?.role === "admin" && <Link to="/admin/returns">Admin</Link>}
      {user?.role === "admin" && <Link to="/admin/report">Report</Link>}
      <span className="spacer" />
      {user ? (
        <>
          <span style={{ fontSize: 13 }}>{user.display_name}</span>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              clearSession();
              navigate("/login");
            }}
          >
            Log out
          </a>
        </>
      ) : (
        <Link to="/login">Log in</Link>
      )}
    </header>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  return getUser() ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <div className="lab-banner">Training lab — not affiliated with BYU. For CS 465 coursework only.</div>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/product/:sku" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/order-status" element={<OrderStatus />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/returns/new" element={<RequireAuth><NewReturn /></RequireAuth>} />
          <Route path="/chat" element={<RequireAuth><Chat /></RequireAuth>} />
          <Route path="/admin/returns" element={<RequireAuth><AdminReturns /></RequireAuth>} />
          <Route path="/admin/report" element={<RequireAuth><AdminReport /></RequireAuth>} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
