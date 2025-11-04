import React, { useState, useEffect } from "react";
import "./BorrowPage.css";

function BorrowPage() {
  const [borrows, setBorrows] = useState([]); // array of borrow records
  const [books, setBooks] = useState([]); // array of books
  const [borrower, setBorrower] = useState("");
  const [bookId, setBookId] = useState(""); // use book id to avoid title-matching problems
  const [loading, setLoading] = useState(false);
  const API_BASE = "http://127.0.0.1:5000"; // change if your backend runs elsewhere

  // helper to format today as yyyy-mm-dd
  const todayISO = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  // fetch books and borrows
  const fetchData = async () => {
    setLoading(true);
    try {
      const [resBooks, resBorrows] = await Promise.all([
        fetch(`${API_BASE}/api/books`),
        fetch(`${API_BASE}/api/borrow`),
      ]);

      const dataBooks = await resBooks.json().catch(() => []);
      const dataBorrows = await resBorrows.json().catch(() => []);

      // defensive: ensure arrays
      setBooks(Array.isArray(dataBooks) ? dataBooks : []);
      setBorrows(Array.isArray(dataBorrows) ? dataBorrows : []);
    } catch (err) {
      console.error("Error fetching borrow data:", err);
      setBooks([]);
      setBorrows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Add borrow: create borrow record + decrement book stock (calls backend endpoints)
  const handleBorrow = async () => {
    if (!borrower.trim()) {
      alert("Please enter borrower name.");
      return;
    }
    if (!bookId) {
      alert("Please select a book.");
      return;
    }

    const selectedBook = books.find((b) => String(b.id) === String(bookId));
    if (!selectedBook) {
      alert("Selected book not found.");
      return;
    }
    if (Number(selectedBook.stock) <= 0) {
      alert("This book is out of stock.");
      return;
    }

    try {
      // 1) create borrow record (borrow_date auto = today)
      const payload = {
        borrower_name: borrower,
        book_title: selectedBook.title,
        borrow_date: todayISO(),
      };
      const res = await fetch(`${API_BASE}/api/borrow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || res.statusText);
      }

      // 2) decrement stock for the book (PUT /api/books/:id)
      // calculate new stock
      const newStock = Number(selectedBook.stock) - 1;
      // try to call backend update; if backend does not support, UI will still refresh
await fetch(`${API_BASE}/api/books/${selectedBook.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...selectedBook, stock: newStock }),
      }).catch((err) => {
        // not fatal; log and continue
        console.warn("Warning updating book stock (maybe backend lacks PUT):", err);
      });

      alert("Borrow recorded.");
      setBorrower("");
      setBookId("");
      fetchData();
    } catch (error) {
      console.error("Error borrowing:", error);
      alert("Failed to borrow: " + (error.message || error));
    }
  };

  // Return: set borrow.status = Returned and return_date = today, then increment book stock
  const handleReturn = async (borrowRecord) => {
    if (!window.confirm("Mark this book as returned?")) return;

    try {
      // 1) mark borrow returned (backend should set return_date + status)
      const res = await fetch(`${API_BASE}/api/borrow/${borrowRecord.id}`, {
        method: "PUT",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || res.statusText);
      }

      // 2) find associated book and increment stock
      // (backend borrow might store only title; find book by title)
      const book = books.find((b) => b.title === borrowRecord.book_title);
      if (book) {
        const newStock = Number(book.stock) + 1;
        await fetch(`${API_BASE}/api/books/${book.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...book, stock: newStock }),
        }).catch((err) => {
          console.warn("Warning updating book stock after return:", err);
        });
      } else {
        console.warn("Book for this borrow not found (can't update stock).");
      }

      alert("Book returned.");
      fetchData();
    } catch (error) {
      console.error("Error returning book:", error);
      alert("Failed to return: " + (error.message || error));
    }
  };

  return (
    <div className="borrow-container">
      <h2>📖 Borrow Management</h2>

      <div className="borrow-form">
        <input
          type="text"
          placeholder="Borrower Name"
          value={borrower}
          onChange={(e) => setBorrower(e.target.value)}
        />

        <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
          <option value="">-- Select Book --</option>
          {books.map((b) => (
            <option key={b.id} value={b.id} disabled={Number(b.stock) <= 0}>
              {b.title} {Number(b.stock) <= 0 ? " (Out)" : ` (${b.stock})`}
            </option>
          ))}
        </select>

        <button onClick={handleBorrow} disabled={loading}>
          Add Borrow
        </button>
      </div>

      <div style={{ marginTop: 16 }}>
        {loading ? (
          <p>Loading...</p>
        ) : (
          <table className="borrow-table">
            <thead>
<tr>
<th>Borrower</th>
                <th>Book</th>
                <th>Borrow Date</th>
                <th>Return Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {Array.isArray(borrows) && borrows.length ? (
                borrows.map((b) => (
                  <tr key={b.id}>
                    <td>{b.borrower_name}</td>
                    <td>{b.book_title}</td>
                    <td>{b.borrow_date || "-"}</td>
                    <td>{b.return_date || "-"}</td>
                    <td>{b.status || (b.return_date ? "Returned" : "Borrowed")}</td>
                    <td>
                      {b.status === "Borrowed" || !b.return_date ? (
                        <button className="return-btn" onClick={() => handleReturn(b)}>
                          Return
                        </button>
                      ) : (
                        "✅"
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center" }}>
                    No borrow records.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default BorrowPage;