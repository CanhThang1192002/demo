# backend/app.py
from datetime import datetime
from flask import Flask, request, jsonify
import os
from werkzeug.utils import secure_filename
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import (
    JWTManager, create_access_token, jwt_required, get_jwt_identity
)

app = Flask(__name__)
CORS(app)

# Trong dev dùng sqlite, khi deploy đổi sang MySQL (XAMPP) nếu cần
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///library.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = 'replace-with-a-strong-secret'

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)
jwt = JWTManager(app)

# Upload settings
ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp"}
AVATAR_FOLDER = os.path.join(app.root_path, "static", "avatars")
os.makedirs(AVATAR_FOLDER, exist_ok=True)

def is_allowed_image(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_IMAGE_EXTENSIONS

def build_avatar_url(user_id: int) -> str | None:
    # find first existing file with supported extensions
    for ext in ["png", "jpg", "jpeg", "gif", "webp"]:
        candidate = os.path.join(AVATAR_FOLDER, f"{user_id}.{ext}")
        if os.path.exists(candidate):
            return f"/static/avatars/{user_id}.{ext}"
    return None


# ========================= MODELS =========================

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(150), unique=True, nullable=False)
    full_name = db.Column(db.String(150))
    password_hash = db.Column(db.String(200), nullable=False)
    role = db.Column(db.String(20), default="user")

    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)


class Book(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    author = db.Column(db.String(100), nullable=False)
    isbn = db.Column(db.String(100))
    year = db.Column(db.String(20))
    genre = db.Column(db.String(50))
    stock = db.Column(db.Integer, default=1)
    available = db.Column(db.Boolean, default=True)


class Borrow(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    borrower_name = db.Column(db.String(100), nullable=False)
    book_title = db.Column(db.String(200), nullable=False)
    borrow_date = db.Column(db.String(20), nullable=False)
    return_date = db.Column(db.String(20))
    status = db.Column(db.String(20), default="Borrowed")


# ========================= AUTH =========================

@app.route("/api/register", methods=["POST"])
def register():
    data = request.json
    email = data.get("email")
    password = data.get("password")
    full_name = data.get("full_name", "")

    if not email or not password:
        return jsonify({"error": "Email and password required"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 400

    pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    user = User(email=email, full_name=full_name, password_hash=pw_hash, role="user")
    db.session.add(user)
    db.session.commit()
    return jsonify({"message": "User registered successfully"}), 201


@app.route("/api/login", methods=["POST"])
def login():
    data = request.json
    email = data.get("email")
    password = data.get("password")
    if not email or not password:
        return jsonify({"error": "Email and password required"}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid credentials"}), 401


    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"email": user.email, "role": user.role}
    )
    return jsonify({
        "access_token": access_token,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role
        }
    })


# ========================= PROFILE ROUTES =========================

@app.route("/api/profile", methods=["GET"])
@jwt_required()
def get_profile():
    identity = get_jwt_identity()
    user = User.query.get(int(identity))
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "avatar_url": build_avatar_url(user.id)
    })


@app.route("/api/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    identity = get_jwt_identity()
    user = User.query.get(int(identity))
    if not user:
        return jsonify({"error": "User not found"}), 404

    data = request.json or {}

    # Chỉ cho phép cập nhật full_name
    forbidden_fields = [k for k in data.keys() if k not in ("full_name",)]
    if forbidden_fields:
        return jsonify({"error": "Only full_name can be updated"}), 400

    if "full_name" in data:
        user.full_name = data.get("full_name") or user.full_name

    db.session.commit()

    return jsonify({
        "message": "Profile updated",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "avatar_url": build_avatar_url(user.id)
        }
    })


@app.route("/api/profile/avatar", methods=["POST"])
@jwt_required()
def upload_avatar():
    identity = get_jwt_identity()
    user = User.query.get(int(identity))
    if not user:
        return jsonify({"error": "User not found"}), 404

    if "avatar" not in request.files:
        return jsonify({"error": "No file part 'avatar'"}), 400
    file = request.files["avatar"]
    if file.filename == "":
        return jsonify({"error": "No selected file"}), 400
    if not is_allowed_image(file.filename):
        return jsonify({"error": "Unsupported file type"}), 400

    filename = secure_filename(file.filename)
    ext = filename.rsplit(".", 1)[1].lower()
    save_name = f"{user.id}.{ext}"
    save_path = os.path.join(AVATAR_FOLDER, save_name)

    # Remove old avatars with other extensions
    for old_ext in ["png", "jpg", "jpeg", "gif", "webp"]:
        old_path = os.path.join(AVATAR_FOLDER, f"{user.id}.{old_ext}")
        if os.path.exists(old_path) and old_path != save_path:
            try:
                os.remove(old_path)
            except OSError:
                pass

    file.save(save_path)
    return jsonify({
        "message": "Avatar uploaded",
        "avatar_url": f"/static/avatars/{save_name}"
    }), 201


@app.route("/api/profile/avatar", methods=["GET"])
@jwt_required()
def get_avatar():
    identity = get_jwt_identity()
    user = User.query.get(int(identity))
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({
        "avatar_url": build_avatar_url(user.id)
    })


# ========================= BOOK ROUTES =========================
# Lưu ý: hiện mình bỏ @jwt_required để dễ test; khi muốn bảo mật bật lại.

@app.route("/api/books", methods=["GET"])
def get_books():
    books = Book.query.all()
    return jsonify([{
        "id": b.id,
        "title": b.title,
        "author": b.author,
        "isbn": b.isbn,
        "year": b.year,
        "genre": b.genre,
        "stock": b.stock,
        "available": b.available
    } for b in books])


@app.route("/api/books", methods=["POST"])
def add_book():
    data = request.json
    new_book = Book(
        title=data.get("title"),
        author=data.get("author"),
        isbn=data.get("isbn"),
        year=data.get("year"),
        genre=data.get("genre"),
        stock=int(data.get("stock", 1)),
        available=(int(data.get("stock", 1)) > 0)
    )
    db.session.add(new_book)
    db.session.commit()
    return jsonify({"message": "Book added successfully"}), 201


@app.route("/api/books/<int:id>", methods=["PUT"])
def update_book(id):
    book = Book.query.get(id)
    if not book:
        return jsonify({"error": "Book not found"}), 404
    data = request.json
    book.title = data.get("title", book.title)
    book.author = data.get("author", book.author)
    book.isbn = data.get("isbn", book.isbn)
    book.year = data.get("year", book.year)
    book.genre = data.get("genre", book.genre)
    book.stock = int(data.get("stock", book.stock))
    book.available = book.stock > 0
    db.session.commit()
    return jsonify({"message": "Book updated"})


@app.route("/api/books/<int:id>", methods=["DELETE"])
def delete_book(id):
    book = Book.query.get(id)
    if not book:
        return jsonify({"error": "Book not found"}), 404
    db.session.delete(book)
    db.session.commit()
    return jsonify({"message": "Book deleted"})


# ========================= BORROW ROUTES =========================

@app.route("/api/borrow", methods=["GET"])
def get_borrow_list():
    borrows = Borrow.query.all()
    return jsonify([{
        "id": b.id,
        "borrower_name": b.borrower_name,
        "book_title": b.book_title,
        "borrow_date": b.borrow_date,
        "return_date": b.return_date,
        "status": b.status
    } for b in borrows])


@app.route("/api/borrow", methods=["POST"])
def borrow_book():
    data = request.json
    book = Book.query.filter_by(title=data.get("book_title")).first()
    if not book:
        return jsonify({"error": "Book not found"}), 404
    if book.stock <= 0:
        return jsonify({"error": "Book out of stock"}), 400
# giảm stock và cập nhật trạng thái
    book.stock -= 1
    book.available = book.stock > 0

    new_borrow = Borrow(
        borrower_name=data.get("borrower_name"),
        book_title=data.get("book_title"),
        borrow_date=data.get("borrow_date", datetime.now().strftime("%Y-%m-%d")),
        status="Borrowed"
    )
    db.session.add(new_borrow)
    db.session.commit()
    return jsonify({"message": "Book borrowed"}), 201


@app.route("/api/borrow/<int:id>", methods=["PUT"])
def return_book(id):
    borrow = Borrow.query.get(id)
    if not borrow:
        return jsonify({"error": "Record not found"}), 404

    book = Book.query.filter_by(title=borrow.book_title).first()
    if book:
        book.stock += 1
        book.available = True

    borrow.status = "Returned"
    borrow.return_date = datetime.now().strftime("%Y-%m-%d")
    db.session.commit()
    return jsonify({"message": "Book returned"})


# ========================= MAIN =========================

if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    app.run(debug=True)