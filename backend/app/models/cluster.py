import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, Boolean, Text, ForeignKey, Enum as SAEnum, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
import enum

from app.database import Base


class ClusterStatus(str, enum.Enum):
    accumulating = "accumulating"            # Weight still accumulating below target threshold
    threshold_reached = "threshold_reached"  # Weight reached target threshold, ready for driver dispatch
    dispatched = "dispatched"                # Driver assigned and dispatched for the batch
    completed = "completed"                  # All pickups in cluster collected & completed
    cancelled = "cancelled"                  # Cluster cancelled


class PickupCluster(Base):
    __tablename__ = "pickup_clusters"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True, nullable=True)
    company_name: Mapped[str] = mapped_column(String(200), default="EcoVision Logistics", nullable=False)

    locality_name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    waste_category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)

    target_threshold_kg: Mapped[float] = mapped_column(Float, default=30.0, nullable=False)
    accumulated_weight_kg: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    status: Mapped[ClusterStatus] = mapped_column(SAEnum(ClusterStatus), default=ClusterStatus.accumulating, index=True)

    assigned_driver_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    assigned_driver_phone: Mapped[str | None] = mapped_column(String(50), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    threshold_reached_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    dispatched_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Relationships
    pickup_requests: Mapped[list["WastePickupRequest"]] = relationship(
        "WastePickupRequest",
        back_populates="cluster",
        lazy="selectin"
    )
