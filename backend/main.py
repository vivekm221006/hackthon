"""
EcoMetrics AI – FastAPI backend entry point.
"""

import json
import logging
import os
import tempfile
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from database import EmissionRecordORM, SimulationRunORM, get_db, init_db
from ghg_engine import calculate_co2e, calculate_scope_totals, get_all_emission_factors, get_scope
from llm_processor import extract_emissions_from_text
from models import (
    EmissionRecordCreate,
    EmissionRecordResponse,
    SimulationParams,
    SimulationResult,
    UploadResponse,
)
from ocr_processor import process_file
from simulation_engine import run_simulation

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("Database initialised")
    yield


app = FastAPI(
    title="EcoMetrics AI",
    version="1.0.0",
    description="GHG emissions tracking and what-if simulation backend",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health ────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.0.0"}


# ── Emission Factors ──────────────────────────────────────────────────────────

@app.get("/api/emission-factors")
async def emission_factors():
    return get_all_emission_factors()


# ── Emission Records ──────────────────────────────────────────────────────────

@app.get("/api/emissions")
async def get_emissions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(EmissionRecordORM).order_by(EmissionRecordORM.created_at.desc())
    )
    records = result.scalars().all()
    record_dicts = [
        {"scope": r.scope, "co2e_kg": r.co2e_kg} for r in records
    ]
    scope_totals = calculate_scope_totals(record_dicts)
    return {
        "records": [EmissionRecordResponse.model_validate(r) for r in records],
        "scope_totals": scope_totals,
    }


@app.delete("/api/emissions/{record_id}")
async def delete_emission(record_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(EmissionRecordORM).where(EmissionRecordORM.id == record_id)
    )
    record = result.scalar_one_or_none()
    if record is None:
        raise HTTPException(status_code=404, detail=f"Record {record_id} not found")
    await db.execute(delete(EmissionRecordORM).where(EmissionRecordORM.id == record_id))
    await db.commit()
    return {"deleted": record_id}


# ── Mock Data ─────────────────────────────────────────────────────────────────

def _build_mock_records() -> list[dict]:
    """Return hardcoded realistic company emission records (~500 t CO2e)."""

    # Core annual records
    annual = [
        {"source_type": "electricity",  "amount": 50_000,   "unit": "kWh",       "company_id": "DEMO-CORP"},
        {"source_type": "natural_gas",  "amount": 2_000,    "unit": "m3",        "company_id": "DEMO-CORP"},
        {"source_type": "diesel",       "amount": 5_000,    "unit": "liters",    "company_id": "DEMO-CORP"},
        {"source_type": "air_travel",   "amount": 200_000,  "unit": "km",        "company_id": "DEMO-CORP"},
        {"source_type": "waste",        "amount": 50,       "unit": "tonnes",    "company_id": "DEMO-CORP"},
        {"source_type": "water",        "amount": 10_000,   "unit": "m3",        "company_id": "DEMO-CORP"},
        {"source_type": "freight_road", "amount": 100_000,  "unit": "tonne_km",  "company_id": "DEMO-CORP"},
    ]

    # Monthly electricity records with seasonal variation (Jan–Dec)
    current_year = datetime.now(timezone.utc).year
    monthly_base_kwh = 4_000
    seasonal_factors = [1.15, 1.10, 1.0, 0.95, 0.90, 0.85, 0.85, 0.90, 0.95, 1.0, 1.05, 1.15]
    month_names = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ]

    monthly = [
        {
            "source_type": "electricity",
            "amount": round(monthly_base_kwh * seasonal_factors[i], 1),
            "unit": "kWh",
            "company_id": "DEMO-CORP",
            "source_file": f"{current_year}-{month_names[i]}-utility-bill.pdf",
        }
        for i in range(12)
    ]

    records = []
    for item in annual + monthly:
        source_type = item["source_type"]
        amount = item["amount"]
        unit = item["unit"]
        co2e_kg = calculate_co2e(source_type, amount, unit)
        scope = get_scope(source_type)
        records.append(
            {
                "id": len(records) + 1,
                "company_id": item.get("company_id"),
                "source_type": source_type,
                "scope": scope,
                "amount": amount,
                "unit": unit,
                "co2e_kg": co2e_kg,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "source_file": item.get("source_file"),
            }
        )
    return records


@app.get("/api/mock-data")
async def mock_data():
    records = _build_mock_records()
    scope_totals = calculate_scope_totals(
        [{"scope": r["scope"], "co2e_kg": r["co2e_kg"]} for r in records]
    )
    return {"records": records, "scope_totals": scope_totals}


# ── Upload / OCR ──────────────────────────────────────────────────────────────

@app.post("/api/upload", response_model=UploadResponse)
async def upload_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    allowed_types = {
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/tiff",
        "image/bmp",
        "image/gif",
        "image/webp",
    }
    content_type = file.content_type or ""
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type: {content_type}. Allowed: PDF or image files.",
        )

    suffix = os.path.splitext(file.filename or "upload")[1] or ".bin"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        raw_text = process_file(tmp_path, content_type)
        ocr_results = extract_emissions_from_text(raw_text or file.filename or "")

        saved_records: list[EmissionRecordResponse] = []
        for ocr in ocr_results:
            try:
                co2e_kg = calculate_co2e(ocr.source_type, ocr.amount, ocr.unit)
                scope = get_scope(ocr.source_type)
            except ValueError:
                logger.warning("Skipping unknown source_type '%s'", ocr.source_type)
                continue

            orm_record = EmissionRecordORM(
                source_type=ocr.source_type,
                scope=scope,
                amount=ocr.amount,
                unit=ocr.unit,
                co2e_kg=co2e_kg,
                source_file=file.filename,
            )
            db.add(orm_record)
            await db.flush()
            saved_records.append(EmissionRecordResponse.model_validate(orm_record))

        await db.commit()
    finally:
        os.unlink(tmp_path)

    return UploadResponse(
        records=saved_records,
        raw_text=raw_text or "",
        ocr_results=ocr_results,
    )


# ── Simulation ────────────────────────────────────────────────────────────────

@app.post("/api/simulate", response_model=SimulationResult)
async def simulate(
    params: SimulationParams,
    db: AsyncSession = Depends(get_db),
):
    result = run_simulation(params)

    run_orm = SimulationRunORM(
        parameters=json.dumps(params.model_dump()),
        results=json.dumps(result.model_dump()),
    )
    db.add(run_orm)
    await db.commit()

    return result
