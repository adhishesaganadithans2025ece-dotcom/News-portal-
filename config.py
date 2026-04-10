import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "fallback-secret")
    JWT_ACCESS_TOKEN_EXPIRES = False  # Tokens don't expire (simplicity)
    DEBUG = True