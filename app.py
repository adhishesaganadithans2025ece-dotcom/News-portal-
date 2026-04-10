from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from config import Config
from models.db import init_db

# Import route blueprints
from routes.articles import articles_bp
from routes.categories import categories_bp
from routes.auth import auth_bp

app = Flask(__name__)
app.config.from_object(Config)

# Enable CORS for all routes
CORS(app)

# Initialize JWT
jwt = JWTManager(app)

# Register blueprints (route groups)
app.register_blueprint(articles_bp, url_prefix="/api/articles")
app.register_blueprint(categories_bp, url_prefix="/api/categories")
app.register_blueprint(auth_bp, url_prefix="/api/auth")

# Serve frontend templates
from flask import render_template

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/article/<article_id>")
def article_detail(article_id):
    return render_template("article.html", article_id=article_id)

@app.route("/admin")
@app.route("/admin/login")
def admin_login():
    return render_template("admin/login.html")

@app.route("/admin/dashboard")
def admin_dashboard():
    return render_template("admin/dashboard.html")

if __name__ == "__main__":
    init_db()  # Initialize database on startup
    app.run(debug=True, port=5000)