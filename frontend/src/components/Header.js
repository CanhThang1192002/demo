import React from "react";
import { NavLink } from "react-router-dom";
import { FaHome, FaBook, FaBookReader, FaUserCircle, FaSignOutAlt } from "react-icons/fa";
import "./Header.css";

function Header() {
  const handleLogout = () => {
  localStorage.removeItem("isLoggedIn"); // ✅ xóa trạng thái login
  alert("👋 You have been logged out!");
  window.location.href = "/login"; // ✅ quay về login
};

  return (
    <header className="header">
      <div className="logo">
        <FaBook style={{ marginRight: "8px", color: "#60a5fa" }} />
        LMS Pro
      </div>

      <nav>
        <NavLink to="/" end>
          <FaHome className="nav-icon" />
          Home
        </NavLink>

        <NavLink to="/books">
          <FaBook className="nav-icon" />
          Books
        </NavLink>

        <NavLink to="/borrow">
          <FaBookReader className="nav-icon" />
          Borrow
        </NavLink>

        <NavLink to="/profile">
          <FaUserCircle className="nav-icon" />
          Profile
        </NavLink>
        <NavLink to="/login">
          <FaUserCircle className="login-icon" />
          Login
        </NavLink>
        <button className="logout-btn" onClick={handleLogout}>
          <FaSignOutAlt style={{ marginRight: "6px" }} />
          Logout (admin)
        </button>
      </nav>
    </header>
  );
}

export default Header;