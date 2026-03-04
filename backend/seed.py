"""Seed the database with initial admin user."""
from database import SessionLocal, engine, Base
from models import User
from auth import hash_password
from config import settings


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing = db.query(User).filter(User.username == settings.ADMIN_USERNAME).first()
        if not existing:
            admin = User(
                username=settings.ADMIN_USERNAME,
                hashed_password=hash_password(settings.ADMIN_PASSWORD),
                display_name="Administrator",
                role="admin",
                ai_suggestions_enabled=True,
            )
            db.add(admin)
            db.commit()
            print(f"✓ Admin user '{settings.ADMIN_USERNAME}' created.")
        else:
            # Update password if it changed in .env
            existing.hashed_password = hash_password(settings.ADMIN_PASSWORD)
            db.commit()
            print(f"✓ Admin user '{settings.ADMIN_USERNAME}' password synced with .env.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
