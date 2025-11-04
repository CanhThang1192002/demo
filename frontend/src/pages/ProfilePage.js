import React, { useEffect, useRef, useState } from "react";
import { FaPen } from "react-icons/fa";
import "./ProfilePage.css";

function ProfilePage() {
  const API = "http://127.0.0.1:5000";
  const savedUser = (() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  })();

  const [user, setUser] = useState({
    name: savedUser?.full_name || "Nguyễn Đình Đức Anh",
    email: savedUser?.email || "23070513@vnu.edu.vn",
    role: savedUser?.role || "Administrator",
    joined: savedUser?.joined || "2025-10-17",
    avatar: savedUser?.avatar || "",
  });
  const [isEditing, setIsEditing] = useState(false);

  // Load avatar khi vào trang
  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) return;
    fetch(`${API}/api/profile/avatar`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) return;
        const url = data.avatar_url ? `${API}${data.avatar_url}` : "";
        if (url) {
          setUser((prev) => ({ ...prev, avatar: url }));
          try {
            const current = localStorage.getItem("user");
            const parsed = current ? JSON.parse(current) : {};
            localStorage.setItem(
              "user",
              JSON.stringify({ ...parsed, avatar: url })
            );
          } catch (_) {}
        }
      })
      .catch(() => {});
  }, []);

  const fileInputRef = useRef(null);

  const handlePickAvatar = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleAvatarSelected = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    // Hiển thị preview ngay lập tức
    const previewUrl = URL.createObjectURL(file);
    setUser((prev) => ({ ...prev, avatar: previewUrl }));

    const token = localStorage.getItem("accessToken");
    if (!token) {
      alert("Vui lòng đăng nhập lại.");
      return;
    }

    const form = new FormData();
    form.append("avatar", file);

    fetch(`${API}/api/profile/avatar`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          if (
            res.status === 422 &&
            (data?.msg || "").toLowerCase().includes("subject must be a string")
          ) {
            localStorage.removeItem("accessToken");
            alert("Phiên đăng nhập đã cũ. Vui lòng đăng nhập lại.");
            return;
          }
          alert(data.error || "Tải ảnh thất bại");
          return;
        }
        const bust = Date.now();
        const url = data.avatar_url ? `${API}${data.avatar_url}?t=${bust}` : "";
        // thay preview bằng url server (có cache-busting)
        setUser((prev) => ({ ...prev, avatar: url }));
        try {
          URL.revokeObjectURL(previewUrl);
        } catch (_) {}
        const nextStored = {
          ...(savedUser || {}),
          full_name: user.name,
          email: user.email,
          role: user.role,
          joined: user.joined,
          avatar: url,
        };
        try {
          localStorage.setItem("user", JSON.stringify(nextStored));
        } catch (_) {}
        alert("✅ Ảnh đại diện đã cập nhật");
      })
      .catch(() => {
        alert("Lỗi kết nối khi tải ảnh");
      });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "name") {
      setUser((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSave = async (e) => {
    console.log("handleSave called");
    e.preventDefault();

    // Chỉ cho phép gọi API khi đang ở chế độ chỉnh sửa
    if (!isEditing) {
      return;
    }
    const token = localStorage.getItem("accessToken");
    if (!token) {
      alert("Vui lòng đăng nhập lại.");
      setIsEditing(false);
      return;
    }
    // token cũ có thể không hợp lệ -> kiểm tra nhanh định dạng JWT
    if ((token.match(/\./g) || []).length !== 2) {
      alert("Token không hợp lệ, vui lòng đăng nhập lại.");
      localStorage.removeItem("accessToken");
      setIsEditing(false);
      return;
    }

    try {
      const res = await fetch(`${API}/api/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          full_name: user.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Nếu dùng token cũ (identity là object) backend sẽ trả 422 với msg này
        if (
          res.status === 422 &&
          (data?.msg || "").toLowerCase().includes("subject must be a string")
        ) {
          localStorage.removeItem("accessToken");
          alert("Phiên đăng nhập đã cũ. Vui lòng đăng nhập lại rồi thử lại.");
          return;
        }
        alert(data.error || "Cập nhật thất bại");
        setIsEditing(false);
        return;
      }

      if (data.user) {
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...data.user,
            // giữ nguyên avatar/joined local tạm nếu có
            avatar: user.avatar,
            joined: user.joined,
          })
        );
        setUser((prev) => ({
          ...prev,
          name: data.user.full_name,
          email: data.user.email,
          role: data.user.role || prev.role,
        }));
      }

      alert("✅ Profile updated");
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      alert("Lỗi kết nối máy chủ");
    }
  };

  return (
    <div className="profile-container">
      <h2 className="profile-title">👤 User Profile</h2>
      <div className="profile-card">
        <div className="profile-avatar-wrapper">
          <div className="profile-avatar-box">
            <img
              className="profile-avatar"
              src={user.avatar}
              alt="User avatar"
            />
            <button
              type="button"
              className="avatar-edit-btn"
              onClick={handlePickAvatar}
              aria-label="Change avatar"
            >
              <FaPen size={14} />
            </button>
            <input
              ref={fileInputRef}
              className="hidden-file-input"
              type="file"
              accept="image/*"
              onChange={handleAvatarSelected}
            />
          </div>
        </div>
        <form onSubmit={handleSave}>
          <label className="profile-label">Name</label>
          <input
            className="profile-input"
            type="text"
            name="name"
            value={user.name}
            onChange={handleChange}
            disabled={!isEditing}
            required
          />

          <label className="profile-label">Email</label>
          <input
            className="profile-input"
            type="email"
            name="email"
            value={user.email}
            onChange={handleChange}
            disabled
            required
          />

          <label className="profile-label">Role</label>
          <input
            className="profile-input"
            type="text"
            name="role"
            value={user.role}
            onChange={handleChange}
            disabled
          />

          <label className="profile-label">Joined</label>
          <input
            className="profile-input"
            type="text"
            name="joined"
            value={user.joined}
            onChange={handleChange}
            disabled
          />

          <div className="profile-actions">
            {isEditing ? (
              <button type="submit" className="btn primary">
                Lưu lại
              </button>
            ) : (
              <button
                type="button"
                className="btn edit"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log("clicked");
                  setIsEditing(true);
                }}
              >
                Chỉnh sửa
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProfilePage;
