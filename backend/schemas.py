from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# ─── Auth ─────────────────────────────────────────────────────────────
class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


# ─── Users ────────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=4)
    display_name: str = Field(min_length=1, max_length=100)
    role: str = "annotator"
    ai_suggestions_enabled: bool = False


class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    is_active: Optional[bool] = None
    ai_suggestions_enabled: Optional[bool] = None
    password: Optional[str] = None


class UserResponse(BaseModel):
    id: int
    username: str
    display_name: str
    role: str
    is_active: bool
    ai_suggestions_enabled: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Projects ─────────────────────────────────────────────────────────
class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = ""


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: str
    status: str
    created_at: datetime
    updated_at: datetime
    sample_count: int = 0
    assigned_users: List[str] = []

    class Config:
        from_attributes = True


# ─── Audio Samples ────────────────────────────────────────────────────
class AudioSampleResponse(BaseModel):
    id: int
    project_id: int
    filename: str
    original_filename: str
    duration: Optional[float]
    sample_rate: Optional[int]
    order_index: int
    status: str = "pending"  # per-user status
    annotation_count: int = 0

    class Config:
        from_attributes = True


# ─── Annotations ──────────────────────────────────────────────────────
class AnnotationCreate(BaseModel):
    label: str
    start_time: float = Field(ge=0)
    end_time: float = Field(gt=0)
    notes: str = ""
    is_ai_suggestion: bool = False
    confidence: Optional[float] = None


class AnnotationUpdate(BaseModel):
    label: Optional[str] = None
    start_time: Optional[float] = None
    end_time: Optional[float] = None
    notes: Optional[str] = None


class AnnotationResponse(BaseModel):
    id: int
    sample_id: int
    user_id: int
    label: str
    start_time: float
    end_time: float
    confidence: Optional[float]
    is_ai_suggestion: bool
    notes: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─── Warnings ─────────────────────────────────────────────────────────
class AnnotationWarning(BaseModel):
    type: str  # "duration", "overlap", "gap", etc.
    severity: str  # "warning", "error"
    message: str
    annotation_ids: List[int] = []


# ─── AI Suggestions ──────────────────────────────────────────────────
class AISuggestionRequest(BaseModel):
    sample_id: int


class AISuggestion(BaseModel):
    label: str
    start_time: float
    end_time: float
    confidence: float


# ─── Project Assignment ──────────────────────────────────────────
class AssignmentCreate(BaseModel):
    user_id: int
    project_id: int


# ─── Sample Notes (whole-file commentary) ─────────────────────────
class SampleNoteUpdate(BaseModel):
    notes: str = ""


class SampleNoteResponse(BaseModel):
    id: int
    sample_id: int
    user_id: int
    notes: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─── Admin Stats ─────────────────────────────────────────────────────
class ProjectStats(BaseModel):
    project_id: int
    project_name: str
    total_samples: int
    assignments: List[dict]


# Resolve forward references
TokenResponse.model_rebuild()
