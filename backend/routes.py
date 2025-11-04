from flask import Blueprint, jsonify, request
from models import db, Book  # import model Book từ models.py

routes = Blueprint('routes', __name__)

@routes.route('/api/books', methods=['GET'])
def get_books():
    books = Book.query.all()
    return jsonify([
        {
            "id": b.id,
            "title": b.title,
            "author": b.author,
            "isbn": b.isbn,
            "year": b.year,
            "genre": b.genre,
            "stock": b.stock,
            "available": b.available
        } for b in books
    ])

@routes.route('/api/books', methods=['POST'])
def add_book():
    data = request.json
    new_book = Book(
        title=data['title'],
        author=data['author'],
        isbn=data['isbn'],
        year=data['year'],
        genre=data['genre'],
        stock=data['stock'],
        available=True
    )
    db.session.add(new_book)
    db.session.commit()
    return jsonify({"message": "Book added successfully"}), 201

@routes.route('/api/books/<int:id>', methods=['DELETE'])
def delete_book(id):
    book = Book.query.get(id)
    if not book:
        return jsonify({"error": "Book not found"}), 404
    db.session.delete(book)
    db.session.commit()
    return jsonify({"message": "Book deleted"})
from flask import request, jsonify
from app import app, db
from models import Borrow

@app.route("/api/borrow", methods=["POST"])
def borrow_book():
    data = request.json
    new_borrow = Borrow(
        borrower_name=data["borrower_name"],
        book_title=data["book_title"],
        borrow_date=data["borrow_date"],
        return_date=data.get("return_date", ""),
        status="Borrowed"
    )
    db.session.add(new_borrow)
    db.session.commit()
    return jsonify({"message": "Book borrowed successfully"}), 201


@app.route("/api/borrow", methods=["GET"])
def get_borrow_list():
    borrows = Borrow.query.all()
    return jsonify([
        {
            "id": b.id,
            "borrower_name": b.borrower_name,
            "book_title": b.book_title,
            "borrow_date": b.borrow_date,
            "return_date": b.return_date,
            "status": b.status
        } for b in borrows
    ])


@app.route("/api/borrow/<int:id>", methods=["PUT"])
def return_book(id):
    borrow = Borrow.query.get(id)
    if not borrow:
        return jsonify({"error": "Borrow record not found"}), 404
    borrow.status = "Returned"
    db.session.commit()
    return jsonify({"message": "Book returned successfully"})