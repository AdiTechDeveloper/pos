import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  FileBarChart2,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Search,
} from "lucide-react";
import { useAppData } from "../context/AppDataContext";
import { getMenuList, getVisibleReportLinks } from "./navMenus";
import useSidebar, { toggleSidebar, useIsDrawer } from "../hooks/useSidebar";
import "../assets/css/app-shell.css";
import useStockExpiryAlerts from "../hooks/useStockExpiryAlerts";
import ExpiryAlertBadge from "./ExpiryAlertBadge";
import ExpiryAlertModal from "./ExpiryAlertModal";
import axios from "axios";
import Swal from "sweetalert2";
import { toast } from "react-toastify";

const BASE_URL = process.env.REACT_APP_API_BASE_URL;

const initialsOf = (name) =>
  String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "U";

// Jump to any page the user can open. Ctrl+K (or /) focuses it.
const PageSearch = ({ role }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const inputRef = useRef(null);

  const pages = useMemo(() => {
    const list = [
      { name: "Dashboard", path: "/dashboard", icon: <LayoutDashboard />, tag: "Page" },
      ...getMenuList(role).map((m) => ({ ...m, tag: "Page" })),
    ];
    if (role === "admin" || role === "manager") {
      getVisibleReportLinks().forEach((r) =>
        list.push({ ...r, icon: <FileBarChart2 />, tag: "Report" }),
      );
    }
    const seen = new Set();
    return list.filter((p) => (seen.has(p.path) ? false : seen.add(p.path)));
  }, [role]);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return pages
      .filter((p) => {
        const hay = `${p.name} ${p.tag}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .slice(0, 8);
  }, [pages, query]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, []);

  const go = (page) => {
    if (!page) return;
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
    navigate(page.path);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div className="app-search" ref={boxRef}>
      <div className="app-search-box">
        <Search size={17} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder="Search pages and reports..."
          aria-label="Search pages and reports"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        <span className="app-search-kbd">Ctrl K</span>
      </div>

      {open && query.trim() && (
        <ul className="app-search-list" role="listbox">
          {results.length === 0 ? (
            <li className="app-search-empty">No page matches "{query.trim()}"</li>
          ) : (
            results.map((p, i) => (
              <li key={p.path}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  className={`app-search-item ${i === active ? "is-active" : ""}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(p)}
                >
                  <span className="app-search-item-icon">{p.icon}</span>
                  <span className="app-search-item-text">{p.name}</span>
                  <span className="app-search-item-tag">{p.tag}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};

const Header = () => {
  const user_data = JSON.parse(localStorage.getItem("user_detail"));
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const appData = useAppData();
  const storeName = appData?.store?.name || "";

  // Close the profile menu on an outside click or Esc.
  useEffect(() => {
    if (!showMenu) return undefined;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setShowMenu(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showMenu]);

  const { alerts, total: alertTotal, loading } = useStockExpiryAlerts();
  const [openExpiryModal, setOpenExpiryModal] = useState(false);

  const [openPasswordModal, setOpenPasswordModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const Toast = Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
      toast.onmouseenter = Swal.stopTimer;
      toast.onmouseleave = Swal.resumeTimer;
    },
  });

  const toggleMenu = () => {
    setShowMenu(!showMenu);
  };

  const handleInputChange = (e) => {
    setPasswordForm({
      ...passwordForm,
      [e.target.name]: e.target.value,
    });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setIsSubmitting(true);

    try {
      const response = await axios.post(
        `${BASE_URL}/api/user/change-password`,
        passwordForm,
        {
          headers: {
            Authorization: `Bearer ${user_data?.token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        },
      );

      toast.success(response.data.message || "Password changed successfully!", {
        position: "top-right",
        autoClose: 3000,
      });

      setPasswordForm({
        current_password: "",
        password: "",
        password_confirmation: "",
      });

      setOpenPasswordModal(false);
    } catch (error) {
      if (error.response && error.response.status === 422) {
        setFormErrors(error.response.data.errors);

        toast.error("Validation failed. Please check the form.", {
          position: "top-right",
        });
      } else {
        toast.error("Something went wrong. Please try again later.", {
          position: "top-right",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      const user_detail = localStorage.getItem("user_detail");
      const user = user_detail ? JSON.parse(user_detail) : null;

      await axios.post(
        `${BASE_URL}/api/logout`,
        {},
        {
          headers: {
            Authorization: `Bearer ${user?.token}`,
            Accept: "application/json",
          },
        },
      );
    } catch (error) {
      console.error("Logout API error:", error);
    }

    document.cookie.split(";").forEach((c) => {
      document.cookie = c
        .replace(/^ +/, "")
        .replace(/=.*/, "=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/");
    });

    localStorage.removeItem("user_detail");
    localStorage.removeItem("cart_detail");
    localStorage.removeItem("cart_total");
    sessionStorage.clear();
    navigate("/");
  };

  const sidebar = useSidebar();
  const isDrawer = useIsDrawer();
  const role = user_data?.user?.role;
  const displayName = user_data?.user?.name || user_data?.user?.username || "User";

  return (
    <div className="header-dashboard app-topbar">
      <div className="wrap">
        <div className="app-topbar-left">
          {/* When the desktop sidebar is icon-only, this button moves into the
              sidebar in place of the logo (see navbar.js). */}
          {(!sidebar.collapsed || isDrawer) && (
            <button
              type="button"
              className="app-topbar-burger"
              onClick={toggleSidebar}
              aria-label="Show or hide menu"
              title="Show or hide menu"
            >
              <Menu size={20} />
            </button>
          )}
        </div>

        <div className="app-topbar-center">
          <PageSearch role={role} />
        </div>

        <div className="app-topbar-right">
          {role !== "superadmin" && (
            <>
              <ExpiryAlertBadge
                total={alertTotal}
                onClick={() => setOpenExpiryModal(true)}
              />
              <ExpiryAlertModal
                open={openExpiryModal}
                onClose={() => setOpenExpiryModal(false)}
                alerts={alerts}
              />
            </>
          )}

          <div className="app-profile" ref={menuRef}>
            <button
              type="button"
              className={`app-profile-btn ${showMenu ? "is-open" : ""}`}
              onClick={toggleMenu}
              aria-haspopup="menu"
              aria-expanded={showMenu}
            >
              <span className="app-avatar">{initialsOf(displayName)}</span>
              <span className="app-profile-who">
                <span className="app-profile-name">{displayName}</span>
                <span className="app-profile-role">{role}</span>
              </span>
              <ChevronDown size={16} className="app-profile-chevron" />
            </button>

            {showMenu && (
              <div className="app-profile-menu" role="menu">
                <div className="app-profile-card">
                  <span className="app-avatar is-lg">{initialsOf(displayName)}</span>
                  <div className="app-profile-card-text">
                    <div className="app-profile-card-name">{displayName}</div>
                    {(storeName || user_data?.user?.username) && (
                      <div className="app-profile-card-sub">
                        {storeName || `@${user_data.user.username}`}
                      </div>
                    )}
                    {role && <span className="app-profile-pill">{role}</span>}
                  </div>
                </div>

                <button
                  type="button"
                  className="app-profile-item"
                  role="menuitem"
                  onClick={() => {
                    setOpenPasswordModal(true);
                    setShowMenu(false);
                  }}
                >
                  <span className="app-profile-item-icon">
                    <KeyRound size={16} />
                  </span>
                  Change password
                </button>

                <a
                  className="app-profile-item"
                  role="menuitem"
                  href="https://vakaro.in/contact"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setShowMenu(false)}
                >
                  <span className="app-profile-item-icon">
                    <LifeBuoy size={16} />
                  </span>
                  Help &amp; support
                </a>

                <div className="app-profile-sep" />

                <button
                  type="button"
                  className="app-profile-item is-danger"
                  role="menuitem"
                  onClick={handleLogout}
                >
                  <span className="app-profile-item-icon">
                    <LogOut size={16} />
                  </span>
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {openPasswordModal && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.55)" }}
          tabIndex="-1"
        >
          <div
            className="modal-dialog modal-dialog-centered"
            style={{ maxWidth: "550px" }}
          >
            <div className="modal-content p-2">
              <div className="modal-header border-0 pb-0">
                <h4 className="modal-title text-4xl text-dark mb-4">
                  Update Your Password
                </h4>
                <button
                  type="button"
                  className="btn-close fs-5"
                  onClick={() => {
                    setOpenPasswordModal(false);
                    setFormErrors({});
                  }}
                ></button>
              </div>
              <form onSubmit={handlePasswordSubmit}>
                <div className="modal-body text-left py-3">
                  <div className="form-group mb-4">
                    <label className="form-label text-3xl mb-2 text-secondary mt-2">
                      Current Password
                    </label>
                    <input
                      type="password"
                      className={`form-control form-control-lg fs-5 ${formErrors.current_password ? "is-invalid border-danger" : "border-secondary-subtle"}`}
                      style={{ padding: "12px 16px", borderRadius: "8px" }}
                      name="current_password"
                      placeholder="Enter current password"
                      value={passwordForm.current_password}
                      onChange={handleInputChange}
                      required
                    />
                    {formErrors.current_password && (
                      <div className="text-danger fw-medium fs-6 mt-1">
                        {formErrors.current_password[0]}
                      </div>
                    )}
                  </div>

                  <div className="form-group mb-4">
                    <label className="form-label text-3xl mb-2 text-secondary mt-2">
                      New Password
                    </label>
                    <input
                      type="password"
                      className={`form-control form-control-lg fs-5 ${formErrors.password ? "is-invalid border-danger" : "border-secondary-subtle"}`}
                      style={{ padding: "12px 16px", borderRadius: "8px" }}
                      name="password"
                      placeholder="Enter new password"
                      value={passwordForm.password}
                      onChange={handleInputChange}
                      required
                    />
                    {formErrors.password && (
                      <div className="text-danger fw-medium fs-6 mt-1">
                        {formErrors.password[0]}
                      </div>
                    )}
                  </div>

                  <div className="form-group mb-3">
                    <label className="form-label text-3xl mb-2 text-secondary mt-2">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      className="form-control form-control-lg fs-5 border-secondary-subtle"
                      style={{ padding: "12px 16px", borderRadius: "8px" }}
                      name="password_confirmation"
                      placeholder="Re-enter new password"
                      value={passwordForm.password_confirmation}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div className="modal-footer border-0 pt-0 gap-2">
                  <button
                    type="button"
                    className="btn btn-light fs-5 px-4 py-2"
                    style={{ borderRadius: "8px" }}
                    onClick={() => {
                      setOpenPasswordModal(false);
                      setFormErrors({});
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary fs-5 px-4 py-2 fw-semibold"
                    style={{ borderRadius: "8px" }}
                    disabled={
                      isSubmitting ||
                      !passwordForm.current_password.trim() ||
                      !passwordForm.password.trim() ||
                      !passwordForm.password_confirmation.trim()
                    }
                  >
                    {isSubmitting ? "Updating..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Header;
