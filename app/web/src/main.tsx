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
import { AdminAnalytics } from "./pages/AdminAnalytics";
import { Chat } from "./pages/Chat";
import { Search } from "./pages/Search";
import { Favorites } from "./pages/Favorites";
import { Notifications } from "./pages/Notifications";
import { Support } from "./pages/Support";
import { Addresses } from "./pages/Addresses";
import { Loyalty } from "./pages/Loyalty";

function Nav() {
  const user = getUser();
  const navigate = useNavigate();
  return (
    <header className="topnav">
      <span className="brand">BYU Store Returns</span>
      <Link to="/">Catalog</Link>
      <Link to="/search">Search</Link>
      <Link to="/order-status">Order Status</Link>
      {user && <Link to="/account">Account</Link>}
      {user && <Link to="/returns/new">New Return</Link>}
      {user && <Link to="/favorites">Wishlist</Link>}
      {user && <Link to="/notifications">Notifications</Link>}
      {user && <Link to="/addresses">Addresses</Link>}
      {user && <Link to="/loyalty">Rewards</Link>}
      {user && <Link to="/support">Support</Link>}
      {user && <Link to="/chat">Cosmo</Link>}
      {user?.role === "admin" && <Link to="/admin/returns">Admin</Link>}
      {user?.role === "admin" && <Link to="/admin/report">Report</Link>}
      {user?.role === "admin" && <Link to="/admin/analytics">Analytics</Link>}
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
          <Route path="/search" element={<Search />} />
          <Route path="/product/:sku" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/order-status" element={<OrderStatus />} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/returns/new" element={<RequireAuth><NewReturn /></RequireAuth>} />
          <Route path="/chat" element={<RequireAuth><Chat /></RequireAuth>} />
          <Route path="/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
          <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="/addresses" element={<RequireAuth><Addresses /></RequireAuth>} />
          <Route path="/loyalty" element={<RequireAuth><Loyalty /></RequireAuth>} />
          <Route path="/support" element={<RequireAuth><Support /></RequireAuth>} />
          <Route path="/admin/returns" element={<RequireAuth><AdminReturns /></RequireAuth>} />
          <Route path="/admin/report" element={<RequireAuth><AdminReport /></RequireAuth>} />
          <Route path="/admin/analytics" element={<RequireAuth><AdminAnalytics /></RequireAuth>} />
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
