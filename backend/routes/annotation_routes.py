import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
import httpx
from sqlalchemy.orm import Session

from database import get_db
from models import (
    User, Annotation, AudioSample, SampleAnnotationStatus,
    ProjectAssignment, SampleNote,
)
from schemas import (
    AnnotationCreate, AnnotationUpdate, AnnotationResponse,
    AnnotationWarning, AISuggestion, SampleNoteUpdate, SampleNoteResponse,
)
from auth import get_current_user, require_admin
from config import settings

router = APIRouter(prefix="/api/annotations", tags=["annotations"])


# ─── Validation rules ────────────────────────────────────────────────
WHEEZE_MIN_DURATION = 0.1   # seconds
WHEEZE_MAX_DURATION = 10.0
INHALE_MIN_DURATION = 0.2
INHALE_MAX_DURATION = 15.0
EXHALE_MIN_DURATION = 0.2
EXHALE_MAX_DURATION = 15.0
CRACKLE_MIN_DURATION = 0.05
CRACKLE_MAX_DURATION = 5.0
RHONCHI_MIN_DURATION = 0.1
RHONCHI_MAX_DURATION = 10.0


def validate_annotations(annotations: List[Annotation]) -> List[AnnotationWarning]:
    """Run all validation rules on the current annotation set."""
    warnings = []

    for ann in annotations:
        duration = ann.end_time - ann.start_time

        # Duration checks
        if ann.label == "wheeze":
            if duration < WHEEZE_MIN_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Wheeze annotation is very short ({duration:.2f}s < {WHEEZE_MIN_DURATION}s)",
                    annotation_ids=[ann.id],
                ))
            if duration > WHEEZE_MAX_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Wheeze annotation is unusually long ({duration:.2f}s > {WHEEZE_MAX_DURATION}s)",
                    annotation_ids=[ann.id],
                ))

        if ann.label == "inhale":
            if duration < INHALE_MIN_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Inhale annotation is very short ({duration:.2f}s < {INHALE_MIN_DURATION}s)",
                    annotation_ids=[ann.id],
                ))
            if duration > INHALE_MAX_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Inhale annotation is unusually long ({duration:.2f}s > {INHALE_MAX_DURATION}s)",
                    annotation_ids=[ann.id],
                ))

        if ann.label == "exhale":
            if duration < EXHALE_MIN_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Exhale annotation is very short ({duration:.2f}s < {EXHALE_MIN_DURATION}s)",
                    annotation_ids=[ann.id],
                ))
            if duration > EXHALE_MAX_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Exhale annotation is unusually long ({duration:.2f}s > {EXHALE_MAX_DURATION}s)",
                    annotation_ids=[ann.id],
                ))

        if ann.label == "crackle":
            if duration < CRACKLE_MIN_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Crackle annotation is very short ({duration:.2f}s < {CRACKLE_MIN_DURATION}s)",
                    annotation_ids=[ann.id],
                ))
            if duration > CRACKLE_MAX_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Crackle annotation is unusually long ({duration:.2f}s > {CRACKLE_MAX_DURATION}s)",
                    annotation_ids=[ann.id],
                ))

        if ann.label == "rhonchi":
            if duration < RHONCHI_MIN_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Rhonchi annotation is very short ({duration:.2f}s < {RHONCHI_MIN_DURATION}s)",
                    annotation_ids=[ann.id],
                ))
            if duration > RHONCHI_MAX_DURATION:
                warnings.append(AnnotationWarning(
                    type="duration",
                    severity="warning",
                    message=f"Rhonchi annotation is unusually long ({duration:.2f}s > {RHONCHI_MAX_DURATION}s)",
                    annotation_ids=[ann.id],
                ))

        if ann.label == "other" and not ann.notes:
            warnings.append(AnnotationWarning(
                type="notes_required",
                severity="warning",
                message=f"'Other' annotation should have a note describing the sound.",
                annotation_ids=[ann.id],
            ))

        if duration <= 0:
            warnings.append(AnnotationWarning(
                type="duration",
                severity="error",
                message=f"Annotation has zero or negative duration ({duration:.2f}s)",
                annotation_ids=[ann.id],
            ))

    return warnings


# ─── CRUD ─────────────────────────────────────────────────────────────
@router.get("/sample/{sample_id}", response_model=dict)
def get_sample_annotations(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sample = db.query(AudioSample).filter(AudioSample.id == sample_id).first()
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    if current_user.role == "admin":
        annotations = (
            db.query(Annotation)
            .filter(Annotation.sample_id == sample_id)
            .order_by(Annotation.start_time)
            .all()
        )
    else:
        annotations = (
            db.query(Annotation)
            .filter(
                Annotation.sample_id == sample_id,
                Annotation.user_id == current_user.id,
            )
            .order_by(Annotation.start_time)
            .all()
        )

    warnings = validate_annotations(annotations)

    return {
        "annotations": [AnnotationResponse.model_validate(a) for a in annotations],
        "warnings": warnings,
    }


@router.post("/sample/{sample_id}", response_model=dict, status_code=201)
def create_annotation(
    sample_id: int,
    req: AnnotationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sample = db.query(AudioSample).filter(AudioSample.id == sample_id).first()
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    if req.start_time >= req.end_time:
        raise HTTPException(status_code=400, detail="start_time must be less than end_time")

    valid_labels = {"inhale", "exhale", "wheeze", "crackle", "rhonchi", "other"}
    if req.label not in valid_labels:
        raise HTTPException(status_code=400, detail=f"Invalid label. Must be one of: {valid_labels}")

    annotation = Annotation(
        sample_id=sample_id,
        user_id=current_user.id,
        label=req.label,
        start_time=req.start_time,
        end_time=req.end_time,
        notes=req.notes,
        is_ai_suggestion=req.is_ai_suggestion,
        confidence=req.confidence,
    )
    db.add(annotation)

    # Update sample status to in_progress
    status_entry = (
        db.query(SampleAnnotationStatus)
        .filter(
            SampleAnnotationStatus.sample_id == sample_id,
            SampleAnnotationStatus.user_id == current_user.id,
        )
        .first()
    )
    if status_entry and status_entry.status == "pending":
        status_entry.status = "in_progress"

    db.commit()
    db.refresh(annotation)

    # Return all annotations + warnings
    all_anns = (
        db.query(Annotation)
        .filter(
            Annotation.sample_id == sample_id,
            Annotation.user_id == current_user.id,
        )
        .order_by(Annotation.start_time)
        .all()
    )
    warnings = validate_annotations(all_anns)

    return {
        "annotation": AnnotationResponse.model_validate(annotation),
        "warnings": warnings,
    }


@router.put("/{annotation_id}", response_model=dict)
def update_annotation(
    annotation_id: int,
    req: AnnotationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    annotation = db.query(Annotation).filter(Annotation.id == annotation_id).first()
    if not annotation:
        raise HTTPException(status_code=404, detail="Annotation not found")
    if annotation.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    if req.label is not None:
        annotation.label = req.label
    if req.start_time is not None:
        annotation.start_time = req.start_time
    if req.end_time is not None:
        annotation.end_time = req.end_time
    if req.notes is not None:
        annotation.notes = req.notes

    db.commit()
    db.refresh(annotation)

    all_anns = (
        db.query(Annotation)
        .filter(
            Annotation.sample_id == annotation.sample_id,
            Annotation.user_id == annotation.user_id,
        )
        .order_by(Annotation.start_time)
        .all()
    )
    warnings = validate_annotations(all_anns)

    return {
        "annotation": AnnotationResponse.model_validate(annotation),
        "warnings": warnings,
    }


@router.delete("/{annotation_id}", status_code=200)
def delete_annotation(
    annotation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    annotation = db.query(Annotation).filter(Annotation.id == annotation_id).first()
    if not annotation:
        raise HTTPException(status_code=404, detail="Annotation not found")
    if annotation.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    sample_id = annotation.sample_id
    user_id = annotation.user_id
    db.delete(annotation)
    db.commit()

    all_anns = (
        db.query(Annotation)
        .filter(Annotation.sample_id == sample_id, Annotation.user_id == user_id)
        .order_by(Annotation.start_time)
        .all()
    )
    warnings = validate_annotations(all_anns)
    return {"warnings": warnings}


# ─── Mark sample complete ─────────────────────────────────────────────
@router.post("/sample/{sample_id}/complete", status_code=200)
def mark_sample_complete(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    status_entry = (
        db.query(SampleAnnotationStatus)
        .filter(
            SampleAnnotationStatus.sample_id == sample_id,
            SampleAnnotationStatus.user_id == current_user.id,
        )
        .first()
    )
    if not status_entry:
        raise HTTPException(status_code=404, detail="Sample status not found")

    status_entry.status = "completed"
    db.commit()

    # Check if all samples in the project are completed
    sample = db.query(AudioSample).filter(AudioSample.id == sample_id).first()
    project_samples = (
        db.query(AudioSample)
        .filter(AudioSample.project_id == sample.project_id)
        .all()
    )
    all_complete = True
    for s in project_samples:
        s_status = (
            db.query(SampleAnnotationStatus)
            .filter(
                SampleAnnotationStatus.sample_id == s.id,
                SampleAnnotationStatus.user_id == current_user.id,
            )
            .first()
        )
        if not s_status or s_status.status != "completed":
            all_complete = False
            break

    if all_complete:
        assignment = (
            db.query(ProjectAssignment)
            .filter(
                ProjectAssignment.project_id == sample.project_id,
                ProjectAssignment.user_id == current_user.id,
            )
            .first()
        )
        if assignment:
            assignment.completed_at = datetime.datetime.utcnow()
            db.commit()

    return {"all_complete": all_complete}


@router.post("/sample/{sample_id}/skip", status_code=200)
def skip_sample(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    status_entry = (
        db.query(SampleAnnotationStatus)
        .filter(
            SampleAnnotationStatus.sample_id == sample_id,
            SampleAnnotationStatus.user_id == current_user.id,
        )
        .first()
    )
    if not status_entry:
        raise HTTPException(status_code=404, detail="Sample status not found")
    status_entry.status = "skipped"
    db.commit()
    return {"detail": "Sample skipped"}


@router.post("/sample/{sample_id}/flag", status_code=200)
def flag_sample(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    status_entry = (
        db.query(SampleAnnotationStatus)
        .filter(
            SampleAnnotationStatus.sample_id == sample_id,
            SampleAnnotationStatus.user_id == current_user.id,
        )
        .first()
    )
    if not status_entry:
        raise HTTPException(status_code=404, detail="Sample status not found")
    status_entry.status = "flagged"
    db.commit()
    return {"detail": "Sample flagged for review"}


@router.post("/sample/{sample_id}/unflag", status_code=200)
def unflag_sample(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    status_entry = (
        db.query(SampleAnnotationStatus)
        .filter(
            SampleAnnotationStatus.sample_id == sample_id,
            SampleAnnotationStatus.user_id == current_user.id,
        )
        .first()
    )
    if not status_entry:
        raise HTTPException(status_code=404, detail="Sample status not found")
    status_entry.status = "in_progress"
    db.commit()
    return {"detail": "Sample unflagged"}


# ─── AI Suggestions ──────────────────────────────────────────────────
@router.post("/sample/{sample_id}/ai-suggest", response_model=List[AISuggestion])
async def get_ai_suggestions(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not settings.AI_API_ENABLED:
        raise HTTPException(status_code=403, detail="AI suggestions are disabled globally")

    if not current_user.ai_suggestions_enabled:
        raise HTTPException(status_code=403, detail="AI suggestions are not enabled for your account")

    sample = db.query(AudioSample).filter(AudioSample.id == sample_id).first()
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    try:
        async with httpx.AsyncClient(timeout=settings.AI_API_TIMEOUT) as client:
            response = await client.post(
                settings.AI_API_URL,
                json={
                    "sample_id": sample_id,
                    "filename": sample.filename,
                    "original_filename": sample.original_filename,
                },
            )
            response.raise_for_status()
            data = response.json()

            suggestions = []
            for item in data.get("predictions", []):
                suggestions.append(AISuggestion(
                    label=item["label"],
                    start_time=item["start_time"],
                    end_time=item["end_time"],
                    confidence=item.get("confidence", 0.0),
                ))
            return suggestions

    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="AI model API timed out")
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=f"AI model API error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error getting AI suggestions: {str(e)}")


# ─── Export (admin) ───────────────────────────────────────────────────
@router.get("/export/{project_id}")
def export_annotations(
    project_id: int,
    format: str = Query(default="json", pattern="^(json|csv)$"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    from fastapi.responses import JSONResponse, StreamingResponse
    import csv
    import io

    samples = db.query(AudioSample).filter(AudioSample.project_id == project_id).all()
    sample_ids = [s.id for s in samples]

    annotations = (
        db.query(Annotation)
        .filter(Annotation.sample_id.in_(sample_ids))
        .order_by(Annotation.sample_id, Annotation.start_time)
        .all()
    )

    sample_map = {s.id: s for s in samples}

    # Build user_id → display_name map
    user_ids = list({a.user_id for a in annotations})
    users = db.query(User).filter(User.id.in_(user_ids)).all()
    user_map = {u.id: u.display_name for u in users}

    if format == "json":
        data = []
        for a in annotations:
            s = sample_map[a.sample_id]
            data.append({
                "annotation_id": a.id,
                "sample_id": a.sample_id,
                "filename": s.original_filename,
                "user_id": a.user_id,
                "annotator": user_map.get(a.user_id, ""),
                "label": a.label,
                "start_time": a.start_time,
                "end_time": a.end_time,
                "duration": round(a.end_time - a.start_time, 4),
                "confidence": a.confidence,
                "is_ai_suggestion": a.is_ai_suggestion,
                "notes": a.notes,
                "created_at": a.created_at.isoformat(),
            })
        return JSONResponse(content=data)

    else:  # csv
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "annotation_id", "sample_id", "filename", "user_id", "annotator",
            "label", "start_time", "end_time", "duration",
            "confidence", "is_ai_suggestion", "notes", "created_at",
        ])
        for a in annotations:
            s = sample_map[a.sample_id]
            writer.writerow([
                a.id, a.sample_id, s.original_filename, a.user_id,
                user_map.get(a.user_id, ""),
                a.label, a.start_time, a.end_time,
                round(a.end_time - a.start_time, 4),
                a.confidence, a.is_ai_suggestion, a.notes,
                a.created_at.isoformat(),
            ])
        output.seek(0)
        return StreamingResponse(
            output,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=project_{project_id}_annotations.csv"},
        )


# ─── Sample Notes (per-file commentary) ──────────────────────────────
@router.get("/sample/{sample_id}/notes", response_model=SampleNoteResponse)
def get_sample_note(
    sample_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = (
        db.query(SampleNote)
        .filter(
            SampleNote.sample_id == sample_id,
            SampleNote.user_id == current_user.id,
        )
        .first()
    )
    if not note:
        # Return empty placeholder
        return SampleNoteResponse(
            id=0, sample_id=sample_id, user_id=current_user.id,
            notes="",
            created_at=datetime.datetime.utcnow(),
            updated_at=datetime.datetime.utcnow(),
        )
    return SampleNoteResponse.model_validate(note)


@router.put("/sample/{sample_id}/notes", response_model=SampleNoteResponse)
def update_sample_note(
    sample_id: int,
    req: SampleNoteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sample = db.query(AudioSample).filter(AudioSample.id == sample_id).first()
    if not sample:
        raise HTTPException(status_code=404, detail="Sample not found")

    note = (
        db.query(SampleNote)
        .filter(
            SampleNote.sample_id == sample_id,
            SampleNote.user_id == current_user.id,
        )
        .first()
    )
    if note:
        note.notes = req.notes
    else:
        note = SampleNote(
            sample_id=sample_id,
            user_id=current_user.id,
            notes=req.notes,
        )
        db.add(note)

    db.commit()
    db.refresh(note)
    return SampleNoteResponse.model_validate(note)


@router.get("/export/{project_id}/sample-notes")
def export_sample_notes(
    project_id: int,
    format: str = Query(default="csv", pattern="^(json|csv)$"),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    from fastapi.responses import JSONResponse, StreamingResponse
    import csv
    import io

    samples = db.query(AudioSample).filter(AudioSample.project_id == project_id).all()
    sample_ids = [s.id for s in samples]
    sample_map = {s.id: s for s in samples}

    notes = (
        db.query(SampleNote)
        .filter(SampleNote.sample_id.in_(sample_ids))
        .order_by(SampleNote.sample_id)
        .all()
    )

    # Build user map
    user_ids = list({n.user_id for n in notes})
    users = db.query(User).filter(User.id.in_(user_ids)).all()
    user_map = {u.id: u.display_name for u in users}

    if format == "json":
        data = []
        for n in notes:
            s = sample_map.get(n.sample_id)
            data.append({
                "sample_id": n.sample_id,
                "filename": s.original_filename if s else "",
                "user_id": n.user_id,
                "annotator": user_map.get(n.user_id, ""),
                "notes": n.notes,
                "updated_at": n.updated_at.isoformat(),
            })
        return JSONResponse(content=data)

    else:  # csv
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "sample_id", "filename", "user_id", "annotator", "notes", "updated_at",
        ])
        for n in notes:
            s = sample_map.get(n.sample_id)
            writer.writerow([
                n.sample_id,
                s.original_filename if s else "",
                n.user_id,
                user_map.get(n.user_id, ""),
                n.notes,
                n.updated_at.isoformat(),
            ])
        output.seek(0)
        return StreamingResponse(
            output,
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=project_{project_id}_sample_notes.csv"},
        )
