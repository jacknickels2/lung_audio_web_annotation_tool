import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, Enum
)
from sqlalchemy.orm import relationship
import enum

from database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    annotator = "annotator"


class ProjectStatus(str, enum.Enum):
    active = "active"
    completed = "completed"
    archived = "archived"


class SampleStatus(str, enum.Enum):
    pending = "pending"
    in_progress = "in_progress"
    completed = "completed"
    skipped = "skipped"
    flagged = "flagged"


class AnnotationLabel(str, enum.Enum):
    inhale = "inhale"
    exhale = "exhale"
    wheeze = "wheeze"
    crackle = "crackle"
    rhonchi = "rhonchi"
    other = "other"


# ─── Users ────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    display_name = Column(String(100), nullable=False)
    role = Column(String(20), default=UserRole.annotator, nullable=False)
    is_active = Column(Boolean, default=True)
    ai_suggestions_enabled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    assignments = relationship("ProjectAssignment", back_populates="user")
    annotations = relationship("Annotation", back_populates="user")


# ─── Projects ─────────────────────────────────────────────────────────
class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    status = Column(String(20), default=ProjectStatus.active)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    samples = relationship("AudioSample", back_populates="project", cascade="all, delete-orphan")
    assignments = relationship("ProjectAssignment", back_populates="project", cascade="all, delete-orphan")


# ─── Project ↔ User Assignments ──────────────────────────────────────
class ProjectAssignment(Base):
    __tablename__ = "project_assignments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    assigned_at = Column(DateTime, default=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    project = relationship("Project", back_populates="assignments")
    user = relationship("User", back_populates="assignments")


# ─── Audio Samples ────────────────────────────────────────────────────
class AudioSample(Base):
    __tablename__ = "audio_samples"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    filename = Column(String(500), nullable=False)
    original_filename = Column(String(500), nullable=False)
    duration = Column(Float, nullable=True)  # seconds
    sample_rate = Column(Integer, nullable=True)
    order_index = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    project = relationship("Project", back_populates="samples")
    annotations = relationship("Annotation", back_populates="sample", cascade="all, delete-orphan")
    sample_statuses = relationship("SampleAnnotationStatus", back_populates="sample", cascade="all, delete-orphan")
    sample_notes = relationship("SampleNote", back_populates="sample", cascade="all, delete-orphan")


# ─── Per-user sample completion tracking ──────────────────────────────
class SampleAnnotationStatus(Base):
    __tablename__ = "sample_annotation_status"

    id = Column(Integer, primary_key=True, index=True)
    sample_id = Column(Integer, ForeignKey("audio_samples.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status = Column(String(20), default=SampleStatus.pending)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    sample = relationship("AudioSample", back_populates="sample_statuses")


# ─── Annotations ──────────────────────────────────────────────────────
class Annotation(Base):
    __tablename__ = "annotations"

    id = Column(Integer, primary_key=True, index=True)
    sample_id = Column(Integer, ForeignKey("audio_samples.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    label = Column(String(20), nullable=False)
    start_time = Column(Float, nullable=False)  # seconds
    end_time = Column(Float, nullable=False)  # seconds
    confidence = Column(Float, nullable=True)  # optional, for AI suggestions
    is_ai_suggestion = Column(Boolean, default=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    sample = relationship("AudioSample", back_populates="annotations")
    user = relationship("User", back_populates="annotations")


# ─── Per-sample notes (whole-file commentary) ─────────────────────────
class SampleNote(Base):
    __tablename__ = "sample_notes"

    id = Column(Integer, primary_key=True, index=True)
    sample_id = Column(Integer, ForeignKey("audio_samples.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    sample = relationship("AudioSample", back_populates="sample_notes")
    user = relationship("User")
