import React from "react";
import "./HomePage.css";

function HomePage() {
  return (
    <div className="homepage">
      <h1>Advanced Library Management System</h1>
      <p>
        Your modern solution for managing books, users, and borrowing history
        with role-based access control and a beautiful user experience.
      </p>

      <div className="features">
        <div className="card">
          <h3>Role-Based Security</h3>
          <p>Separate access for Admin, Librarian, and Users using JWT.</p>
        </div>
        <div className="card">
          <h3>Real-Time Catalog</h3>
          <p>View book availability and manage stock with real-time updates.</p>
        </div>
        <div className="card">
          <h3>Advanced Profiles</h3>
          <p>Personalized user profiles with avatar uploads and borrowing history.</p>
        </div>
      </div>
    </div>
  );
}

export default HomePage;