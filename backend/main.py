from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from datetime import datetime
import math
import random

app = FastAPI()

# Allow frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage (OK for hackathon)
DATA = []

# ==============================
# Models
# ==============================
class NoiseData(BaseModel):
    lat: float
    lon: float
    noise: float
    label: str | None = "Unknown"

# ==============================
# Dummy Data Generators
# ==============================
def generate_housing_data():
    return [
        {"id": 1, "name": "Serene Valley Apartments", "area": "Greenwood", "noise_level": "Low (35dB)", "price": "$1200/mo", "desc": "Surrounded by nature, perfect for peace lovers."},
        {"id": 2, "name": "Quiet Haven Estates", "area": "Westside", "noise_level": "Very Low (30dB)", "price": "$1500/mo", "desc": "Strict noise ordinances enforced. Gated community."},
        {"id": 3, "name": "Library District Condos", "area": "Central", "noise_level": "Low (40dB)", "price": "$1100/mo", "desc": "Next to the public library and botanical gardens."},
        {"id": 4, "name": "Tranquil Heights", "area": "Hilltop", "noise_level": "Moderate-Low (45dB)", "price": "$1300/mo", "desc": "Away from highway traffic."}
    ]

def generate_parks_data():
    return [
        {"id": 1, "name": "Central Quiet Park", "lat": 20.60, "lon": 78.97, "suitability": "High", "reason": "Low acoustic pollution, dense tree cover."},
        {"id": 2, "name": "Riverside Walkway", "lat": 20.58, "lon": 78.95, "suitability": "Medium", "reason": "Good for jogging, moderate traffic noise nearby."},
        {"id": 3, "name": "Northside Playground", "lat": 20.61, "lon": 78.98, "suitability": "High", "reason": "Residential zone, very safe for kids."}
    ]

def generate_doctors_data():
    return [
        {"id": 1, "name": "Dr. Sarah Smith (ENT)", "clinic": "HearClear Clinic", "distance": "1.2 km", "rating": 4.8},
        {"id": 2, "name": "Dr. Rajesh Kumar", "clinic": "City ENT Hospital", "distance": "3.5 km", "rating": 4.5},
        {"id": 3, "name": "Dr. Emily Chen", "clinic": "Sound Health Center", "distance": "5.0 km", "rating": 4.9}
    ]

# ==============================
# APIs
# ==============================
@app.post("/upload")
def upload_noise(data: NoiseData):
    record = {
        "latitude": data.lat,
        "longitude": data.lon,
        "noise_level": data.noise,
        "noise_label": data.label,
        "timestamp": datetime.utcnow().isoformat()
    }
    DATA.append(record)
    return {"status": "saved", "total_points": len(DATA)}

@app.get("/data")
def get_all_data():
    return DATA

@app.get("/nearby")
def get_nearby(lat: float, lon: float, radius_km: float = 1):
    result = []
    for d in DATA:
        dist = haversine(lat, lon, d["latitude"], d["longitude"])
        if dist <= radius_km:
            result.append(d)
    return result

@app.get("/heatmap")
def heatmap(lat: float = 20.5937, lon: float = 78.9629):
    # Return real data + dummy background data to simulate a realistic regional acoustic environment (200km radius)
    base_data = []
    
    # 1. Real Data (if any nearby)
    for d in DATA:
        val = max(0, min(1, (d["noise_level"] - 30) / 90))
        base_data.append({
            "lat": d["latitude"],
            "lng": d["longitude"],
            "intensity": val 
        })

    # 2. Regional Dummy Data: Simulate multiple zones over a 200km radius (~1.8 degrees)
    # 1 deg ~ 111km. 200km ~ 1.8 deg.
    
    # Zone 1: Urban Cores (Red/Orange) - Multiple hotspots within 50km
    for _ in range(300):
        base_data.append({
            "lat": lat + random.uniform(-0.4, 0.4),
            "lng": lon + random.uniform(-0.4, 0.4),
            "intensity": random.uniform(0.7, 1.0)
        })

    # Zone 2: Suburban Clusters (Yellow) - Mid-range (up to 100km)
    for _ in range(400):
        base_data.append({
            "lat": lat + random.uniform(-0.9, 0.9),
            "lng": lon + random.uniform(-0.9, 0.9),
            "intensity": random.uniform(0.4, 0.6)
        })

    # Zone 3: Rural/Quiet Zones (Green) - Extended range (up to 200km / 1.8 deg)
    for _ in range(400):
        base_data.append({
            "lat": lat + random.uniform(-1.8, 1.8),
            "lng": lon + random.uniform(-1.8, 1.8),
            "intensity": random.uniform(0.1, 0.3)
        })
        
    return base_data

# New Endpoints
@app.get("/housing")
def get_housing():
    return generate_housing_data()

@app.get("/parks")
def get_parks():
    return generate_parks_data()

@app.get("/doctors")
def get_doctors():
    return generate_doctors_data()

# ==============================
# Utility
# ==============================
def haversine(lat1, lon1, lat2, lon2):
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(math.radians(lat1)) * \
        math.cos(math.radians(lat2)) * math.sin(dlon/2)**2
    return R * (2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)))
