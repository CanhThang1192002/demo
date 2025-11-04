import React, { useState, useEffect } from "react";
import "./BooksPage.css";

function BooksPage() {
  const [books, setBooks] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showBorrowForm, setShowBorrowForm] = useState(false);

  const [newBook, setNewBook] = useState({
    title: "",
    author: "",
    isbn: "",
    year: "",
    genre: "",
    stock: 1,
  });
  const [editBook, setEditBook] = useState({});
  const [borrowData, setBorrowData] = useState({
    borrower_name: "",
    book_title: "",
  });

  const [search, setSearch] = useState(""); // realtime search (title only)
  const [sortBy, setSortBy] = useState(null); // 'title' or 'stock'
  const [sortDir, setSortDir] = useState(1); // 1 asc, -1 desc

  // fetch books
  const fetchBooks = async () => {
    try {
      const res = await fetch("http://127.0.0.1:5000/api/books");
      const data = await res.json();
      setBooks(data);
    } catch (error) {
      console.error("Error fetching books:", error);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, []);

  // ---------------- Add book ----------------
  const handleSave = async () => {
    if (!newBook.title || !newBook.author) {
      alert("Please fill title and author.");
      return;
    }
    try {
      const res = await fetch("http://127.0.0.1:5000/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newBook,
          stock: Number(newBook.stock || 0),
        }),
      });
      if (res.ok) {
        setShowForm(false);
        setNewBook({ title: "", author: "", isbn: "", year: "", genre: "", stock: 1 });
        fetchBooks();
      } else {
        const err = await res.json().catch(()=>({}));
        alert("Failed to add book: " + (err.message || res.statusText));
      }
    } catch (error) {
      console.error("Error adding book:", error);
    }
  };

  // ---------------- Delete book ----------------
  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this book?")) return;
    try {
      const res = await fetch(`http://127.0.0.1:5000/api/books/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchBooks();
      } else {
        alert("Failed to delete book.");
      }
    } catch (error) {
      console.error("Error deleting book:", error);
    }
  };

  // ---------------- Edit book ----------------
  const handleEdit = (book) => {
    if (book.stock === 0) {
      alert("Cannot edit when stock = 0. Increase stock first or add a new record.");
      return;
    }
    setEditBook({ ...book });
    setShowEditForm(true);
  };

  const handleUpdate = async () => {
    try {
      const res = await fetch(`http://127.0.0.1:5000/api/books/${editBook.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
body: JSON.stringify({ ...editBook, stock: Number(editBook.stock || 0) }),
      });
      if (res.ok) {
        setShowEditForm(false);
        fetchBooks();
      } else {
        alert("Failed to update book.");
      }
    } catch (error) {
      console.error("Error updating book:", error);
    }
  };

  // ---------------- Borrow from BooksPage ----------------
  const openBorrowForm = (book) => {
    if (book.stock === 0) {
      alert("This book is out of stock and cannot be borrowed.");
      return;
    }
    setBorrowData({ borrower_name: "", book_title: book.title });
    setShowBorrowForm(true);
  };

  const handleBorrow = async () => {
    if (!borrowData.borrower_name || !borrowData.book_title) {
      alert("Please enter borrower name.");
      return;
    }
    try {
      const res = await fetch("http://127.0.0.1:5000/api/borrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          borrower_name: borrowData.borrower_name,
          book_title: borrowData.book_title,
          // backend sets borrow_date automatically if coded so; if not, we can send date:
          borrow_date: new Date().toLocaleDateString("en-CA"), // yyyy-mm-dd
        }),
      });
      if (res.ok) {
        alert("Borrow recorded.");
        setShowBorrowForm(false);
        fetchBooks();
      } else {
        const err = await res.json().catch(()=>({}));
        alert("Failed to borrow: " + (err.error || err.message || res.statusText));
      }
    } catch (error) {
      console.error("Error borrowing:", error);
    }
  };

  // ---------------- Search + Sort ----------------
  // Search (title only, case-insensitive)
  const searched = books.filter((b) =>
    b.title.toLowerCase().includes((search || "").toLowerCase())
  );

  // Sort
  const sorted = [...searched].sort((a, b) => {
    if (!sortBy) return 0;
    if (sortBy === "title") {
      return a.title.localeCompare(b.title) * sortDir;
    }
    if (sortBy === "stock") {
      return (a.stock - b.stock) * sortDir;
    }
    return 0;
  });

  // ---------------- Dashboard stats ----------------
  const totalBooks = books.length;
  const totalAvailable = books.reduce((acc, b) => acc + (b.stock > 0 ? 1 : 0), 0);
  const totalOutOfStock = books.reduce((acc, b) => acc + (b.stock === 0 ? 1 : 0), 0);
  const sumStock = books.reduce((acc, b) => acc + (Number(b.stock) || 0), 0);

  // helper to toggle sorting
  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir(sortDir * -1);
    } else {
      setSortBy(field);
      setSortDir(1);
    }
  };

  return (
    <div className="books-container">
      {/* DASHBOARD */}
      <div className="dashboard">
        <div className="dash-item">
          <div className="dash-label">Total Titles</div>
          <div className="dash-value">{totalBooks}</div>
        </div>
        <div className="dash-item">
<div className="dash-label">Total Copies</div>
<div className="dash-value">{sumStock}</div>
        </div>
        <div className="dash-item">
          <div className="dash-label">Available Titles</div>
          <div className="dash-value">{totalAvailable}</div>
        </div>
        <div className="dash-item danger">
          <div className="dash-label">Out of Stock</div>
          <div className="dash-value">{totalOutOfStock}</div>
        </div>
      </div>

      {/* BOOK MANAGEMENT */}
      <div className="book-management">
        <div className="header-section">
          <h2>📘 Book Management</h2>
          <div className="right-tools">
            <input
              type="text"
              placeholder="🔍 Search books..."
              className="search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="add-btn" onClick={() => setShowForm(true)}>
              + Add New Book
            </button>
          </div>
        </div>

        <table className="book-table">
          <thead>
            <tr>
              <th onClick={() => toggleSort("title")} className="sortable">
                Title {sortBy === "title" ? (sortDir === 1 ? "▲" : "▼") : ""}
              </th>
              <th>Author</th>
              <th>ISBN</th>
              <th onClick={() => toggleSort("stock")} className="sortable">
                Stock {sortBy === "stock" ? (sortDir === 1 ? "▲" : "▼") : ""}
              </th>
              <th>Available</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: "center", color: "#777" }}>
                  No books found.
                </td>
              </tr>
            ) : (
              sorted.map((book) => (
                <tr key={book.id} className={book.stock === 0 ? "out-of-stock" : ""}>
                  <td>{book.title}</td>
                  <td>{book.author}</td>
                  <td>{book.isbn}</td>
                  <td>
                    {book.stock === 0 ? (
                      <span className="no-stock">❌ Out of stock</span>
                    ) : (
                      book.stock
                    )}
                  </td>
                  <td>{book.available ? "✅" : "❌"}</td>
                  <td className="actions-cell">
                    <button
                      className="borrow-btn"
                      onClick={() => openBorrowForm(book)}
                      disabled={book.stock === 0}
                      title={book.stock === 0 ? "Out of stock" : "Borrow this book"}
                    >
                      ➕ Borrow
                    </button>

                    <button
                      className={`edit-btn ${book.stock === 0 ? "disabled" : ""}`}
onClick={() => handleEdit(book)}
                      disabled={book.stock === 0}
title={book.stock === 0 ? "Cannot edit when stock = 0" : "Edit"}
                    >
                      ✏️
                    </button>

                    <button
                      className="delete-btn"
                      onClick={() => handleDelete(book.id)}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* LIBRARY CATALOG (unchanged) */}
      <div className="library-catalog">
        <h2>📚 Library Catalog</h2>
        {books.length === 0 ? (
          <p>No books available.</p>
        ) : (
          <ul>
            {books.map((book) => (
              <li key={book.id}>
                <strong>{book.title}</strong> — {book.author}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* FORM ADD NEW BOOK */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Add New Book</h3>
            <input type="text" placeholder="Title" value={newBook.title} onChange={(e)=>setNewBook({...newBook,title:e.target.value})} />
            <input type="text" placeholder="Author" value={newBook.author} onChange={(e)=>setNewBook({...newBook,author:e.target.value})} />
            <input type="text" placeholder="ISBN" value={newBook.isbn} onChange={(e)=>setNewBook({...newBook,isbn:e.target.value})} />
            <input type="text" placeholder="Year" value={newBook.year} onChange={(e)=>setNewBook({...newBook,year:e.target.value})} />
            <input type="text" placeholder="Genre" value={newBook.genre} onChange={(e)=>setNewBook({...newBook,genre:e.target.value})} />
            <input type="number" placeholder="Stock" value={newBook.stock} onChange={(e)=>setNewBook({...newBook,stock:e.target.value})} />
            <div className="button-row">
              <button className="cancel-btn" onClick={()=>setShowForm(false)}>Cancel</button>
              <button className="save-btn" onClick={handleSave}>💾 Save Book</button>
            </div>
          </div>
        </div>
      )}

      {/* FORM EDIT BOOK */}
      {showEditForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Edit Book</h3>
            <input type="text" value={editBook.title || ""} onChange={(e)=>setEditBook({...editBook,title:e.target.value})} />
            <input type="text" value={editBook.author || ""} onChange={(e)=>setEditBook({...editBook,author:e.target.value})} />
            <input type="text" value={editBook.isbn || ""} onChange={(e)=>setEditBook({...editBook,isbn:e.target.value})} />
            <input type="number" value={editBook.stock || 0} onChange={(e)=>setEditBook({...editBook,stock:e.target.value})} />
<div className="button-row">
<button className="cancel-btn" onClick={()=>setShowEditForm(false)}>Cancel</button>
              <button className="save-btn" onClick={handleUpdate}>💾 Save Changes</button>
            </div>
          </div>
        </div>
      )}

      {/* FORM BORROW (quick from BooksPage) */}
      {showBorrowForm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Borrow Book</h3>
            <input type="text" placeholder="Borrower Name" value={borrowData.borrower_name} onChange={(e)=>setBorrowData({...borrowData,borrower_name:e.target.value})} />
            <input type="text" value={borrowData.book_title} readOnly />
            <div className="button-row">
              <button className="cancel-btn" onClick={()=>setShowBorrowForm(false)}>Cancel</button>
              <button className="save-btn" onClick={handleBorrow}>💾 Borrow</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BooksPage;