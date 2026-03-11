from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
from datetime import datetime


# ── Emission Records ──────────────────────────────────────────────────────────

class EmissionRecordBase(BaseModel):
    company_id: Optional[str] = None
    source_type: str
    scope: int
    amount: float
    unit: str
    co2e_kg: float
    source_file: Optional[str] = None


class EmissionRecordCreate(EmissionRecordBase):
    pass


class EmissionRecordResponse(EmissionRecordBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


# ── Simulation ────────────────────────────────────────────────────────────────

class SimulationParams(BaseModel):
    ev_fleet_pct: float = Field(0.0, ge=0, le=100, description="EV fleet adoption percentage")
    remote_work_days: float = Field(0.0, ge=0, le=5, description="Remote work days per week")
    renewable_energy_pct: float = Field(0.0, ge=0, le=100, description="Renewable energy percentage")
    supply_chain_opt_pct: float = Field(0.0, ge=0, le=100, description="Supply chain optimisation percentage")
    baseline_co2e_tonnes: float = Field(..., gt=0, description="Baseline total CO2e in tonnes")


class YearProjection(BaseModel):
    year: int
    co2e_tonnes: float
    cost_savings_usd: float
    reduction_pct: float


class SimulationResult(BaseModel):
    year_projections: list[YearProjection]
    total_reduction_pct: float
    total_cost_savings_usd: float


# ── OCR / Upload ──────────────────────────────────────────────────────────────

class OCRResult(BaseModel):
    source_type: str
    amount: float
    unit: str
    confidence: float = Field(0.0, ge=0.0, le=1.0)


class UploadResponse(BaseModel):
    records: list[EmissionRecordResponse]
    raw_text: str
    ocr_results: list[OCRResult]
