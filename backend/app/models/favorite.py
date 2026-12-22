import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Text, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class FavoriteCenter(Base):
    __tablename__ = "favorite_centers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    center_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("recycling_centers.id", ondelete="CASCADE"), index=True, nullable=False)
    
    notes: Mapped[str | None] = mapped_column(Text)
    last_visited_at: Mapped[datetime | None] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="favorite_centers")
    center: Mapped["RecyclingCenter"] = relationship("RecyclingCenter")
