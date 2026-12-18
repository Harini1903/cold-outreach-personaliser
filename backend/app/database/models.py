
from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func

from app.database.connection import Base


class EmailHistory(Base):
    __tablename__ = "email_history"

    id = Column(Integer, primary_key=True, index=True)

    prospect_name = Column(String(255), nullable=False)
    job_title = Column(String(255))
    company = Column(String(255))
    profile_summary = Column(Text)

    goal = Column(String(255))
    tone = Column(String(100))
    product_description = Column(Text)

    sender_name = Column(String(255))
    sender_designation = Column(String(255))
    sender_company = Column(String(255))

    generated_subject = Column(String(500))
    generated_email = Column(Text)
    follow_up_message = Column(Text)

    ai_provider = Column(String(50))
    ai_model = Column(String(100))

    # Google Calendar follow-up details
    calendar_event_id = Column(String(255), nullable=True)
    calendar_event_link = Column(Text, nullable=True)
    follow_up_scheduled_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
