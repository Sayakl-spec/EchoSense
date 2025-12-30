// ============================================================================
// GLOBAL VARIABLES
// ============================================================================
let audioContext;
let analyser;
let dataArray;
let source;
let stream;

let map;
let userMarker;
let accuracyCircle;  // Visual indicator of location accuracy
let vectorHeatGroup; // Group for the vector-based heatmap circles
let heatPoints = [];

let watchId = null;
let animationId = null;

// DOM ELEMENTS (Check existence to avoid errors on other pages)
const canvas = document.getElementById("visualization");
const ctx = canvas ? canvas.getContext("2d") : null;

const silenceScoreElement = document.getElementById("silenceScore");
const noiseLevelElement = document.getElementById("noiseLevel");
const statusElement = document.getElementById("status");
const statusIndicator = document.getElementById("statusIndicator");

// ============================================================================
// MAP INITIALIZATION
// ============================================================================
function initMap() {
  if (!document.getElementById("map")) return;

  // Initialize map
  map = L.map("map").setView([20.5937, 78.9629], 5);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap"
  }).addTo(map);

  // Initialize Vector-based Heatmap Group (Standardized circles)
  vectorHeatGroup = L.layerGroup().addTo(map);

  map.on('locationfound', onLocationFound);
  map.on('locationerror', onLocationError);

  // Add Search Control
  L.Control.geocoder({
    defaultMarkGeocode: false
  })
    .on('markgeocode', function (e) {
      const bbox = e.geocode.bbox;
      const poly = L.polygon([
        bbox.getSouthEast(),
        bbox.getNorthEast(),
        bbox.getNorthWest(),
        bbox.getSouthWest()
      ]);
      map.fitBounds(poly.getBounds());

      // Update marker and heatmap
      createDraggableMarker(e.geocode.center);
    })
    .addTo(map);
}

/**
 * VECTOR-BASED HEATMAP GRADING
 * (Uses native Leaflet circles for guaranteed visibility)
 * 200km scale requires large circles (approx 5km - 10km radius)
 */
function getNoiseColor(intensity) {
  if (intensity < 0.3) return '#00ff00'; // Green
  if (intensity < 0.6) return '#ffff00'; // Yellow
  if (intensity < 0.8) return '#ff8c00'; // Orange
  return '#ff0000';                      // Red
}

function renderVectorHeatmap(pts) {
  if (!vectorHeatGroup) return;
  vectorHeatGroup.clearLayers();

  // Create a soft "blur" effect by using very low opacity and overlapping large circles
  pts.forEach(p => {
    L.circle([p[0], p[1]], {
      radius: 12000, // Slightly larger for better blending
      stroke: false,
      fillColor: getNoiseColor(p[2]),
      fillOpacity: 0.15, // Low opacity allows map text to show through
      interactive: false,
      className: 'heatmap-blob' // Custom class for CSS filter
    }).addTo(vectorHeatGroup);
  });
}

function onLocationFound(e) {
  const accuracy = e.accuracy; // meters

  // Draw accuracy circle to show GPS uncertainty
  if (accuracyCircle) {
    map.removeLayer(accuracyCircle);
  }

  accuracyCircle = L.circle(e.latlng, {
    radius: accuracy,
    color: '#3388ff',
    fillColor: '#3388ff',
    fillOpacity: 0.15,
    weight: 2,
    opacity: 0.5
  }).addTo(map);

  // Log accuracy for debugging
  console.log(`Location accuracy: ±${Math.round(accuracy)}m`);

  createDraggableMarker(e.latlng, accuracy);
}

function onLocationError(e) {
  console.warn("Location failed, utilizing center.", e.message);
  createDraggableMarker(map.getCenter());
}

function createDraggableMarker(latlng, accuracy = null) {
  // Don't clear heatmap - we want regional data to stay visible

  if (userMarker) {
    userMarker.setLatLng(latlng);
  } else {
    const accuracyText = accuracy ? `<br><small>Accuracy: ±${Math.round(accuracy)}m</small>` : '';

    userMarker = L.marker(latlng, { draggable: true, title: "Drag me to your exact spot!" })
      .addTo(map)
      .bindPopup(`📍 <b>You are here</b>${accuracyText}<br>Drag to update heatmap region`)
      .openPopup();

    // Event: When user finishes dragging, update the heatmap context
    userMarker.on('dragend', function (event) {
      const position = userMarker.getLatLng();
      console.log("Drag ended at:", position);

      // Remove accuracy circle when manually dragging (user knows exact position)
      if (accuracyCircle) {
        map.removeLayer(accuracyCircle);
        accuracyCircle = null;
      }

      // Visual feedback
      userMarker.bindPopup("📍 Fetching regional data<br>Please wait...").openPopup();
      map.panTo(position); // Re-center map on new location to ensure user sees the update

      fetchHeatmapData(position.lat, position.lng);
    });
  }
  // Fetch initial regional data
  fetchHeatmapData(latlng.lat, latlng.lng);
}

async function fetchHeatmapData(lat, lng) {
  try {
    const res = await fetch(`http://localhost:8000/heatmap?lat=${lat}&lon=${lng}`);
    const data = await res.json();

    // Check if data is empty even if fetch succeeded
    if (!data || data.length === 0) {
      throw new Error("Backend returned empty data");
    }

    const pts = data.map(d => [d.lat, d.lng, d.intensity]);

    renderVectorHeatmap(pts);

    if (userMarker) userMarker.bindPopup(`📍 200km Grading Ready<br>Visualizing ${pts.length} regional sectors.`).openPopup();
  } catch (e) {
    console.warn("Backend unavailable. Simulating vector regional data...", e);
    const fallback = [];
    // 200km simulation scale
    for (let i = 0; i < 400; i++) {
      fallback.push([
        lat + (Math.random() * 3.6 - 1.8),
        lng + (Math.random() * 3.6 - 1.8),
        Math.random()
      ]);
    }
    renderVectorHeatmap(fallback);
  }
}



// ============================================================================
// REAL-TIME LOCATION TRACKING
// ============================================================================
function startRealtimeLocation() {
  if (!map) return;
  if (!userMarker) {
    map.locate({ setView: true });
  }
}
function startExactRealtimeLocation() {
  if (!navigator.geolocation) {
    alert("Geolocation not supported");
    return;
  }

  // Use getCurrentPosition to avoid spamming updates that reset the map view constantly
  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      createDraggableMarker({ lat, lng });
      if (map) map.setView([lat, lng], 8); // Zoom 8 is perfect for 200km view
    },
    err => {
      console.error("GPS error", err);
      if (map) createDraggableMarker(map.getCenter());
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

// ============================================================================
// AUDIO ANALYSIS && STANDARDS
// ============================================================================
async function startListening() {
  document.getElementById("startBtn").disabled = true;
  document.getElementById("stopBtn").disabled = false;
  if (statusElement) statusElement.innerText = "Listening...";

  startExactRealtimeLocation();


  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;

    source = audioContext.createMediaStreamSource(stream);
    source.connect(analyser);

    dataArray = new Uint8Array(analyser.frequencyBinCount);

    analyze();
  } catch (err) {
    alert("Microphone access denied!");
    stopListening();
  }
}

function stopListening() {
  document.getElementById("startBtn").disabled = false;
  document.getElementById("stopBtn").disabled = true;
  if (statusElement) statusElement.innerText = "Stopped";

  if (stream) stream.getTracks().forEach(t => t.stop());
  if (audioContext && audioContext.state !== 'closed') audioContext.close();
  cancelAnimationFrame(animationId);
}

// ============================================================================
// ANALYZE AUDIO → HEATMAP
// ============================================================================
function analyze() {
  analyser.getByteFrequencyData(dataArray);

  const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

  // Simple Mapping
  // 0 -> ~10dB (Faint)
  // 255 -> ~120dB (Extreme)
  const db = Math.floor(10 + (avg / 255) * 110);

  if (noiseLevelElement) noiseLevelElement.innerText = `${db} dB`;
  if (silenceScoreElement) silenceScoreElement.innerText = `Silence Score: ${calculateSilenceScore(db)}`;

  const label = getNoiseLabel(db);
  if (statusElement) statusElement.innerText = label;

  // Add live vector point occasionally
  if (Math.random() < 0.2 && userMarker) {
    const { lat, lng } = userMarker.getLatLng();
    const intensity = Math.max(0.1, Math.min(1, (db - 30) / 70));
    L.circle([lat, lng], {
      radius: 10000,
      stroke: false,
      fillColor: getNoiseColor(intensity),
      fillOpacity: 0.2,
      className: 'heatmap-blob'
    }).addTo(vectorHeatGroup);
  }

  drawWave();

  // Send data to backend occasionally
  if (Math.random() < 0.05 && userMarker) {
    const { lat, lng } = userMarker.getLatLng();
    uploadData(lat, lng, db, label);
  }

  animationId = requestAnimationFrame(analyze);
}

async function uploadData(lat, lon, noise, label) {
  try {
    await fetch('http://localhost:8000/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lon, noise, label })
    });
  } catch (e) { /* ignore silent fails */ }
}

// ============================================================================
// HEATMAP UPDATE
// ============================================================================
function updateHeatmap(db) {
  if (!userMarker) return;

  const { lat, lng } = userMarker.getLatLng();

  // Normalize db for heatmap intensity (0.0 to 1.0)
  // map 30dB -> 0.1 intensity
  // map 100dB -> 1.0 intensity
  let intensity = (db - 30) / 70;
  intensity = Math.max(0.0, Math.min(1.0, intensity));

  heatPoints.push([lat, lng, intensity]);
  if (heatPoints.length > 50) heatPoints.shift();
}

// ============================================================================
// UTILS
// ============================================================================
function calculateSilenceScore(db) {
  // If < 30dB, it's perfect (100)
  // If > 90dB, it's 0.
  if (db <= 30) return 100;
  if (db >= 90) return 0;
  // Linear drop between 30 and 90
  return Math.round(100 - ((db - 30) / 60) * 100);
}

function getNoiseLabel(db) {
  // Scientifically aligned categories
  if (db < 20) return "Faint";
  if (db < 40) return "Conversation";
  if (db < 60) return "Moderate";
  if (db < 80) return "Loud";
  if (db < 100) return "Very Loud";
  if (db < 120) return "Painful";
  return "Dangerous";
}

// ============================================================================
// VISUALIZATION
// ============================================================================
function drawWave() {
  if (!ctx || !canvas) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#00f260";
  ctx.beginPath();

  const sliceWidth = canvas.width / dataArray.length;
  let x = 0;

  for (let i = 0; i < dataArray.length; i++) {
    const v = dataArray[i] / 128.0;
    const y = v * canvas.height / 2;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }

    x += sliceWidth;
  }

  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();
}

// ============================================================================
// INIT
// ============================================================================
window.onload = function () {
  initMap();

  // Inject CSS to blur the heatmap blobs so they look like a real heatmap
  // and use blend modes to keep map labels readable.
  const style = document.createElement('style');
  style.innerHTML = `
    .heatmap-blob {
      filter: blur(15px);
      mix-blend-mode: multiply;
      pointer-events: none !important;
    }
    /* For Dark Mode maps if used */
    .page-home .heatmap-blob {
      mix-blend-mode: screen; 
      filter: blur(20px);
      opacity: 0.6;
    }
  `;
  document.head.appendChild(style);
};
