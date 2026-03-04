import os
import uuid
import shutil
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

from database import get_db
from models import (
    User, Project, AudioSample, ProjectAssignment,
    SampleAnnotationStatus, Annotation,
)
from schemas import (
    ProjectCreate, ProjectUpdate, ProjectResponse,
    AudioSampleResponse, AssignmentCreate, ProjectStats,
)
from auth import require_admin, get_current_user
from config import settings

router = APIRouter(prefix="/api/projects", tags=["projects"])

UPLOAD_DIR = settings.UPLOAD_DIR


# ─── CRUD ─────────────────────────────────────────────────────────────
@router.get("/", response_model=List[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == "admin":
        projects = db.query(Project).all()
    else:
        # Only show assigned projects
        assignment_ids = [
            a.project_id
            for a in db.query(ProjectAssignment)
            .filter(ProjectAssignment.user_id == current_user.id)
            .all()
        ]
        projects = db.query(Project).filter(Project.id.in_(assignment_ids)).all()

    result = []
    for p in projects:
        assigned_users = [a.user.display_name for a in p.assignments]
        result.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                description=p.description,
                status=p.status,
                created_at=p.created_at,
                updated_at=p.updated_at,
                sample_count=len(p.samples),
                assigned_users=assigned_users,
            )
        )
    return result


@router.post("/", response_model=ProjectResponse, status_code=201)
def create_project(
    req: ProjectCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = Project(name=req.name, description=req.description)
    db.add(project)
    db.commit()
    db.refresh(project)
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status,
        created_at=project.created_at,
        updated_at=project.updated_at,
        sample_count=0,
        assigned_users=[],
    )


@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    req: ProjectUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if req.name is not None:
        project.name = req.name
    if req.description is not None:
        project.description = req.description
    if req.status is not None:
        project.status = req.status
    db.commit()
    db.refresh(project)
    assigned_users = [a.user.display_name for a in project.assignments]
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status,
        created_at=project.created_at,
        updated_at=project.updated_at,
        sample_count=len(project.samples),
        assigned_users=assigned_users,
    )


@router.delete("/{project_id}", status_code=204)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    # Clean up audio files
    for sample in project.samples:
        filepath = os.path.join(UPLOAD_DIR, sample.filename)
        if os.path.exists(filepath):
            os.remove(filepath)
    db.delete(project)
    db.commit()


# ─── Assignments ──────────────────────────────────────────────────────
@router.post("/{project_id}/assign", status_code=201)
def assign_user(
    project_id: int,
    req: AssignmentCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    user = db.query(User).filter(User.id == req.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    existing = (
        db.query(ProjectAssignment)
        .filter(
            ProjectAssignment.project_id == project_id,
            ProjectAssignment.user_id == req.user_id,
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="User already assigned")

    assignment = ProjectAssignment(project_id=project_id, user_id=req.user_id)
    db.add(assignment)

    # Create sample statuses for the user
    for sample in project.samples:
        status_entry = SampleAnnotationStatus(
            sample_id=sample.id, user_id=req.user_id, status="pending"
        )
        db.add(status_entry)

    db.commit()
    return {"detail": "User assigned successfully"}


@router.delete("/{project_id}/assign/{user_id}", status_code=204)
def unassign_user(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    assignment = (
        db.query(ProjectAssignment)
        .filter(
            ProjectAssignment.project_id == project_id,
            ProjectAssignment.user_id == user_id,
        )
        .first()
    )
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    db.delete(assignment)
    db.commit()


# ─── Audio Upload ─────────────────────────────────────────────────────
# Allowed audio file extensions
ALLOWED_EXTENSIONS = {".wav", ".mp3", ".flac", ".ogg", ".m4a", ".aac", ".wma"}
MAX_FILE_SIZE = 100 * 1024 * 1024  # 100MB per file


@router.post("/{project_id}/samples/upload", status_code=201)
async def upload_samples(
    project_id: int,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    project_dir = os.path.join(UPLOAD_DIR, str(project_id))
    os.makedirs(project_dir, exist_ok=True)

    max_order = (
        db.query(AudioSample)
        .filter(AudioSample.project_id == project_id)
        .count()
    )

    uploaded = []
    for i, file in enumerate(files):
        # Validate file extension
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type: {file.filename}. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}"
            )
        
        # Validate filename is safe (prevent path traversal)
        if ".." in file.filename or "/" in file.filename or "\\" in file.filename:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid filename: {file.filename}"
            )
        
        stored_name = f"{uuid.uuid4().hex}{ext}"
        file_path = os.path.join(project_dir, stored_name)

        # Write file with size validation
        file_size = 0
        with open(file_path, "wb") as f:
            while chunk := await file.read(8192):
                file_size += len(chunk)
                if file_size > MAX_FILE_SIZE:
                    f.close()
                    os.remove(file_path)  # Clean up partial file
                    raise HTTPException(
                        status_code=400,
                        detail=f"File too large: {file.filename}. Max size: {MAX_FILE_SIZE // (1024*1024)}MB"
                    )
                f.write(chunk)

        sample = AudioSample(
            project_id=project_id,
            filename=f"{project_id}/{stored_name}",
            original_filename=file.filename,
            order_index=max_order + i,
        )
        db.add(sample)
        db.flush()

        # Create status entries for existing assignees
        assignees = (
            db.query(ProjectAssignment)
            .filter(ProjectAssignment.project_id == project_id)
            .all()
        )
        for a in assignees:
            status_entry = SampleAnnotationStatus(
                sample_id=sample.id, user_id=a.user_id, status="pending"
            )
            db.add(status_entry)

        uploaded.append(sample.id)

    db.commit()
    return {"detail": f"{len(uploaded)} files uploaded", "sample_ids": uploaded}


# ─── Samples List ─────────────────────────────────────────────────────
@router.get("/{project_id}/samples", response_model=List[AudioSampleResponse])
def list_samples(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    samples = (
        db.query(AudioSample)
        .filter(AudioSample.project_id == project_id)
        .order_by(AudioSample.order_index)
        .all()
    )

    result = []
    for s in samples:
        # Get user-specific status
        status_entry = (
            db.query(SampleAnnotationStatus)
            .filter(
                SampleAnnotationStatus.sample_id == s.id,
                SampleAnnotationStatus.user_id == current_user.id,
            )
            .first()
        )
        annotation_count = (
            db.query(Annotation)
            .filter(
                Annotation.sample_id == s.id,
                Annotation.user_id == current_user.id,
            )
            .count()
        )
        result.append(
            AudioSampleResponse(
                id=s.id,
                project_id=s.project_id,
                filename=s.filename,
                original_filename=s.original_filename,
                duration=s.duration,
                sample_rate=s.sample_rate,
                order_index=s.order_index,
                status=status_entry.status if status_entry else "pending",
                annotation_count=annotation_count,
            )
        )
    return result


# ─── Admin Stats ──────────────────────────────────────────────────────
@router.get("/{project_id}/stats", response_model=ProjectStats)
def get_project_stats(
    project_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    total_samples = len(project.samples)
    assignments = []
    for a in project.assignments:
        completed = (
            db.query(SampleAnnotationStatus)
            .filter(
                SampleAnnotationStatus.user_id == a.user_id,
                SampleAnnotationStatus.sample_id.in_([s.id for s in project.samples]),
                SampleAnnotationStatus.status == "completed",
            )
            .count()
        )
        total_annotations = (
            db.query(Annotation)
            .filter(
                Annotation.user_id == a.user_id,
                Annotation.sample_id.in_([s.id for s in project.samples]),
            )
            .count()
        )
        assignments.append({
            "user_id": a.user_id,
            "display_name": a.user.display_name,
            "samples_completed": completed,
            "total_annotations": total_annotations,
            "completed_at": a.completed_at.isoformat() if a.completed_at else None,
        })

    return ProjectStats(
        project_id=project.id,
        project_name=project.name,
        total_samples=total_samples,
        assignments=assignments,
    )
