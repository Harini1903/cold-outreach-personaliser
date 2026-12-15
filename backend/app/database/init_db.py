
from app.database.connection import engine, Base
from app.database.models import EmailHistory

def create_tables():
    Base.metadata.create_all(bind=engine)
    print("SQLite database and tables created successfully!")

if __name__ == "__main__":
    create_tables()

