import React, { useState } from 'react';
import './App.css';
import { Line } from 'react-chartjs-2';
import { BlastVisualizer } from './BlastVisualizer';
import { MapContainer, TileLayer, Circle, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default marker icon in Leaflet + React
// @ts-expect-error _getIconUrl is a private property not exposed in type definitions
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  map.setView(center, map.getZoom());
  return null;
}
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

function CFDVisualizer({ data }: { data: number[] }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 8;
    const cellSize = canvas.width / size;

    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const val = data[i * 8 + j] || 0;
        const intensity = Math.min(255, Math.max(0, val * 2));
        ctx.fillStyle = `rgb(0, ${intensity}, ${intensity})`;
        ctx.fillRect(j * cellSize, i * cellSize, cellSize, cellSize);
      }
    }
  }, [data]);

  return (
    <div className="cfd-container">
      <h3>2D PRESSURE FIELD</h3>
      <canvas 
        ref={canvasRef} 
        width={200} 
        height={200} 
        className="cfd-canvas"
      />
    </div>
  );
}

interface TelemetryMetric {
  fp_ops: number;
  bytes_accessed: number;
  execution_time_us: number;
}

function HardwareTelemetry({ metrics, currentStep }: { metrics: TelemetryMetric[], currentStep: number }) {
  if (!metrics || metrics.length === 0 || currentStep === 0) {
    return (
      <div className="hardware-telemetry">
        <div className="telemetry-row">SYSTEM IDLE</div>
      </div>
    );
  }
  const currentMetrics = metrics[currentStep - 1] || { fp_ops: 0, bytes_accessed: 0, execution_time_us: 1 };
  
  const mflops = (currentMetrics.fp_ops / currentMetrics.execution_time_us).toFixed(2);
  const bandwidth = (currentMetrics.bytes_accessed / currentMetrics.execution_time_us / 1024).toFixed(2); // MB/s
  
  return (
    <div className="hardware-telemetry">
      <div className="telemetry-row">
        <div className="telemetry-item">
          <span className="label">PERFORMANCE:</span>
          <span className="value">{mflops} MFLOPS</span>
        </div>
        <div className="telemetry-item">
          <span className="label">BANDWIDTH:</span>
          <span className="value">{bandwidth} MB/s</span>
        </div>
      </div>
      <div className="telemetry-row">
        <div className="telemetry-item cooling">
          <span className="label">FREON COOLING:</span>
          <span className="status">OPERATIONAL</span>
          <div className="cooling-bar">
            <div className="cooling-fill"></div>
          </div>
        </div>
      </div>
    </div>
  );
}

type Instruction = string | Record<string, unknown>;

function InstructionDebugger({ instructions }: { instructions: Instruction[] }) {
  if (!instructions || instructions.length === 0) {
    return (
      <div className="instruction-debugger">
        <h3>SYSTEM CONSOLE</h3>
        <div className="console-line">WAITING FOR PROGRAM...</div>
      </div>
    );
  }

  return (
    <div className="instruction-debugger">
      <h3>SYSTEM CONSOLE</h3>
      <div className="instruction-list">
        {instructions.map((instr, i) => {
          const isObj = typeof instr === 'object' && instr !== null;
          const mnemonic = (isObj ? Object.keys(instr)[0] : String(instr)) || 'UNKNOWN';
          const params = isObj ? JSON.stringify((instr as Record<string, unknown>)[mnemonic]) : '';
          return (
            <div key={i} className="console-line">
              <span className="addr">[{i.toString(16).padStart(4, '0')}]</span>
              <span className="mnemonic">{mnemonic.toUpperCase()}</span>
              <span className="params">{params}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VectorRegisterMonitor({ vRegs, sRegs }: { vRegs: number[][], sRegs: number[] }) {
  const [selectedReg, setSelectedReg] = useState(0);
  
  if (!vRegs || vRegs.length === 0) {
    return (
      <div className="register-monitor">
        <h3>VECTOR REGISTER MONITOR</h3>
        <div className="status-msg">NO VECTOR DATA AT THIS STEP</div>
      </div>
    );
  }

  const currentVReg = vRegs[selectedReg] || [];
  const safeSRegs = sRegs || [];

  return (
    <div className="register-monitor">
      <h3>VECTOR REGISTER MONITOR</h3>
      <div className="scalar-row">
        {safeSRegs.map((val, i) => (
          <div key={i} className="scalar-item">
            <span className="label">S{i}:</span>
            <span className="value">{typeof val === 'number' ? val.toFixed(4) : 'N/A'}</span>
          </div>
        ))}
      </div>
      <div className="vector-tabs">
        {vRegs.map((_, i) => (
          <button 
            key={i} 
            className={`reg-tab ${selectedReg === i ? 'active' : ''}`}
            onClick={() => setSelectedReg(i)}
          >
            V{i}
          </button>
        ))}
      </div>
      <div className="vector-grid">
        {currentVReg.map((val, i) => (
          <div key={i} className="vector-cell" title={`V${selectedReg}[${i}]`}>
            {typeof val === 'number' ? val.toFixed(2) : '0.00'}
          </div>
        ))}
      </div>
    </div>
  );
}

type SimTemplate = 'HEAT' | 'WAVE' | 'BLAST' | 'FALLOUT' | 'CFD';
type ProfileType = 'SPIKE' | 'STEP' | 'SINE' | 'GRADIENT';
type BoundaryCondition = 'FIXED' | 'INSULATED' | 'CYCLIC';

function App() {
  const [initialData, setInitialData] = useState(new Array(64).fill(0).map((_, i) => (i >= 30 && i <= 34 ? 100 : 0)));
  const [alpha, setAlpha] = useState(0.1);
  const [iterations, setIterations] = useState(50);
  const [history, setHistory] = useState<number[][]>([]);
  const [vHistory, setVHistory] = useState<number[][][]>([]);
  const [sHistory, setSHistory] = useState<number[][]>([]);
  const [program, setProgram] = useState<Instruction[]>([]);
  const [metricsHistory, setMetricsHistory] = useState<TelemetryMetric[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [unit, setUnit] = useState<'C' | 'K' | 'F'>('C');
  const [boundaryCondition, setBoundaryCondition] = useState<BoundaryCondition>('FIXED');
  const [cooling, setCooling] = useState(0.01);
  const [sourceIntensity, setSourceIntensity] = useState(5.0);
  const [sourcePosition, setSourcePosition] = useState(32);
  const [simTemplate, setSimTemplate] = useState<SimTemplate>('HEAT');
  const [location, setLocation] = useState<[number, number]>([34.0522, -118.2437]); // LA
  const [zipCode, setZipCode] = useState('');
  const [yieldKt, setYieldKt] = useState(100); // 100 kilotons
  const [windSpeed, setWindSpeed] = useState(10);
  const [windDirection, setWindDirection] = useState(45);
  const [fetchingWeather, setFetchingWeather] = useState(false);

  const materials: Record<string, number> = {
    CUSTOM: 0.1,
    COPPER: 0.45,
    IRON: 0.15,
    ALUMINUM: 0.35,
    WATER: 0.05,
    WAVE_MEDIUM: 0.25,
    AIR_PARTICLES: 0.02
  };

  const setProfile = (type: 'SPIKE' | 'STEP' | 'SINE' | 'GRADIENT') => {
    let newData = new Array(64).fill(0);
    switch (type) {
      case 'SPIKE':
        if (simTemplate === 'BLAST') {
          // For BLAST, spike at node 0 (center)
          newData[0] = sourceIntensity || 100;
        } else {
          newData = newData.map((_, i) => (i >= 30 && i <= 34 ? 100 : 0));
        }
        break;
      case 'STEP':
        newData = newData.map((_, i) => (i < 32 ? 100 : 0));
        break;
      case 'SINE':
        newData = newData.map((_, i) => 50 + 50 * Math.sin((i / 64) * Math.PI * 2));
        break;
      case 'GRADIENT':
        newData = newData.map((_, i) => (i / 63) * 100);
        break;
    }
    setInitialData(newData);
    setHistory([]);
    setCurrentStep(0);
  };

  const convertTemp = (c: number) => {
    switch (unit) {
      case 'K': return c + 273.15;
      case 'F': return (c * 9/5) + 32;
      default: return c;
    }
  };

  const getUnitRange = () => {
    switch (unit) {
      case 'K': return { min: 273.15, max: 373.15 };
      case 'F': return { min: 32, max: 212 };
      default: return { min: 0, max: 100 };
    }
  };

  const getTimeElapsed = () => {
    // Arbitrary scaling for real-world feel
    switch (simTemplate) {
      case 'BLAST': return `${(currentStep * 0.5).toFixed(1)} SECS`;
      case 'HEAT': return `${(currentStep * 15).toFixed(0)} MINS`;
      case 'FALLOUT': return `${(currentStep * 20).toFixed(0)} MINS`;
      default: return `${currentStep} STEPS`;
    }
  };

  const getDynamicBlastRadius = () => {
    const currentData = (history && history[currentStep]) || initialData;
    // Find furthest node with significant pressure (> 0.5)
    let maxIdx = 0;
    if (currentData && Array.isArray(currentData)) {
      for (let i = 0; i < currentData.length; i++) {
        if (currentData[i] > 0.5) maxIdx = i;
      }
    }
    // Radius = Node Index * Scaling * sqrt(yield)
    // Scale so that index 10 at 100kt = 5000m
    const baseScale = 50; 
    return maxIdx * baseScale * Math.sqrt(yieldKt);
  };

  const lookupZip = async () => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?postalcode=${zipCode}&country=USA&format=json`);
      const data = await response.json();
      if (data.length > 0) {
        const newLoc: [number, number] = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
        setLocation(newLoc);
        // Automatically fetch weather for new location if fallout mode
        if (simTemplate === 'FALLOUT') fetchWeather(newLoc);
      }
    } catch (e) {
      console.error("Zip lookup failed", e);
    }
  };

  const fetchWeather = async (coords = location) => {
    setFetchingWeather(true);
    try {
      const response = await fetch(`http://localhost:3001/api/weather?lat=${coords[0]}&lon=${coords[1]}`);
      const data = await response.json();
      setWindSpeed(data.wind_speed);
      setWindDirection(data.wind_deg);
    } catch (e) {
      console.error("Weather fetch failed", e);
    }
    setFetchingWeather(false);
  };

  const runSimulation = async () => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:3001/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          initialData, 
          alpha, 
          iterations, 
          boundaryCondition,
          cooling,
          sourceIntensity,
          sourcePosition,
          template: simTemplate,
          yieldKt,
          windSpeed,
          windDirection
        }),
      });
      const data = await response.json();
      
      if (data && data.history && Array.isArray(data.history)) {
        setHistory(data.history);
        setVHistory(data.vRegisters || []);
        setSHistory(data.sRegisters || []);
        setProgram(data.program || []);
        setMetricsHistory(data.metrics || []);
        setCurrentStep(Math.max(0, data.history.length - 1));
      } else {
        console.error('Invalid simulation data received:', data);
      }
    } catch (error) {
      console.error('Simulation failed:', error);
    }
    setLoading(false);
  };

  const chartData = {
    labels: new Array(64).fill(0).map((_, i) => i.toString()),
    datasets: [
      {
        label: `Temperature (${unit}) at Step ${currentStep}`,
        data: (history[currentStep] || initialData).map(convertTemp),
        borderColor: 'rgb(255, 99, 132)',
        backgroundColor: 'rgba(255, 99, 132, 0.5)',
        tension: 0.4,
      },
    ],
  };

  const range = getUnitRange();

  return (
    <div className="app-container">
      <h1>CRAY-SMELTER // VECTOR PDE VISUALIZER</h1>
      
      <div className="main-grid">
        <div className="control-panel">
          <h3>CONTROL PANEL</h3>
          <div className="control-item">
            <label htmlFor="template-select">SIMULATION TYPE: </label>
            <select 
              id="template-select"
              className="cray-select"
              value={simTemplate}
              onChange={(e) => setSimTemplate(e.target.value as SimTemplate)}
              title="Select Simulation Physics Model"
            >
              <option value="HEAT">HEAT DIFFUSION (PDE)</option>
              <option value="WAVE">WAVE EQUATION (ACOUSTICS)</option>
              <option value="BLAST">BLAST RADIUS (HYDRODYNAMICS)</option>
              <option value="FALLOUT">FALLOUT PLUME (ADVECTION)</option>
              <option value="CFD">2D FLUID (NAVIER-STOKES)</option>
            </select>
          </div>
          {(simTemplate === 'BLAST' || simTemplate === 'FALLOUT') && (
            <>
              <div className="control-item">
                <label htmlFor="zip-input">ZIP CODE: </label>
                <input 
                  id="zip-input"
                  type="text" 
                  className="cray-input"
                  value={zipCode} 
                  onChange={(e) => setZipCode(e.target.value)} 
                  placeholder="90210"
                  title="Enter Target Zip Code"
                />
                <button onClick={lookupZip} className="cray-button-small">SET</button>
              </div>
              {simTemplate === 'BLAST' && (
                <div className="control-item">
                  <label htmlFor="yield-input">YIELD (KT): </label>
                  <input 
                    id="yield-input"
                    type="number" 
                    className="cray-input"
                    value={yieldKt} 
                    onChange={(e) => setYieldKt(parseInt(e.target.value))} 
                    title="Explosive Yield in Kilotons"
                  />
                </div>
              )}
              {simTemplate === 'FALLOUT' && (
                <>
                  <div className="control-item">
                    <label htmlFor="wind-speed">WIND SPEED (m/s): </label>
                    <input 
                      id="wind-speed"
                      type="number" 
                      className="cray-input"
                      value={windSpeed} 
                      onChange={(e) => setWindSpeed(parseFloat(e.target.value))} 
                      title="Wind Speed"
                    />
                  </div>
                  <div className="control-item">
                    <label htmlFor="wind-dir">WIND DIR (°): </label>
                    <input 
                      id="wind-dir"
                      type="number" 
                      className="cray-input"
                      value={windDirection} 
                      onChange={(e) => setWindDirection(parseInt(e.target.value))} 
                      title="Wind Direction (Degrees)"
                    />
                  </div>
                  <button 
                    onClick={() => fetchWeather()} 
                    className="cray-button-full" 
                    disabled={fetchingWeather}
                  >
                    {fetchingWeather ? 'FETCHING...' : 'FETCH LIVE WEATHER'}
                  </button>
                </>
              )}
            </>
          )}
          <div className="control-item">
            <label htmlFor="profile-select">INITIAL PROFILE: </label>
            <select 
              id="profile-select"
              className="cray-select"
              onChange={(e) => setProfile(e.target.value as ProfileType)}
              title="Select Initial Temperature Distribution"
            >
              <option value="SPIKE">CENTER SPIKE</option>
              <option value="STEP">STEP FUNCTION</option>
              <option value="SINE">SINE WAVE</option>
              <option value="GRADIENT">LINEAR GRADIENT</option>
            </select>
          </div>
          <div className="control-item">
            <label htmlFor="boundary-select">BOUNDARY TYPE: </label>
            <select 
              id="boundary-select"
              className="cray-select"
              value={boundaryCondition}
              onChange={(e) => setBoundaryCondition(e.target.value as BoundaryCondition)}
              title="Select Boundary Condition"
            >
              <option value="FIXED">FIXED (0°C)</option>
              <option value="INSULATED">INSULATED (NEUMANN)</option>
              <option value="CYCLIC">CYCLIC (PERIODIC)</option>
            </select>
          </div>
          <div className="control-item">
            <label htmlFor="unit-select">METRIC UNIT: </label>
            <select 
              id="unit-select"
              className="cray-select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as 'C' | 'K' | 'F')}
              title="Select Temperature Metric"
            >
              <option value="C">CELSIUS (°C)</option>
              <option value="K">KELVIN (K)</option>
              <option value="F">FAHRENHEIT (°F)</option>
            </select>
          </div>
          <div className="control-item">
            <label htmlFor="material-select">MATERIAL: </label>
            <select 
              id="material-select"
              className="cray-select"
              onChange={(e) => setAlpha(materials[e.target.value])}
              title="Select Simulation Material"
            >
              <option value="CUSTOM">CUSTOM (ALPHA)</option>
              <option value="COPPER">COPPER (0.45)</option>
              <option value="ALUMINUM">ALUMINUM (0.35)</option>
              <option value="IRON">IRON (0.15)</option>
              <option value="WATER">WATER (0.05)</option>
            </select>
          </div>
          <div className="control-item">
            <label htmlFor="alpha-input">DIFFUSION (α): </label>
            <input 
              id="alpha-input"
              type="number" 
              className="cray-input"
              value={alpha} 
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAlpha(parseFloat(e.target.value))} 
              step="0.01" 
              title="Diffusion Coefficient"
            />
          </div>
          <div className="control-item">
            <label htmlFor="cooling-input">COOLING (γ): </label>
            <input 
              id="cooling-input"
              type="number" 
              className="cray-input"
              value={cooling} 
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCooling(parseFloat(e.target.value))} 
              step="0.005" 
              title="Environmental Cooling Coefficient"
            />
          </div>
          <div className="control-item">
            <label htmlFor="source-intensity">SOURCE INT: </label>
            <input 
              id="source-intensity"
              type="number" 
              className="cray-input"
              value={sourceIntensity} 
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSourceIntensity(parseFloat(e.target.value))} 
              step="0.1" 
              title="Internal Heat Source Intensity"
            />
          </div>
          <div className="control-item">
            <label htmlFor="source-pos">SOURCE POS: </label>
            <input 
              id="source-pos"
              type="number" 
              className="cray-input"
              value={sourcePosition} 
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSourcePosition(parseInt(e.target.value))} 
              min="0"
              max="63"
              title="Internal Heat Source Node Index"
            />
          </div>
          <div className="control-item">
            <label htmlFor="iterations-input">ITERATIONS: </label>
            <input 
              id="iterations-input"
              type="number" 
              className="cray-input"
              value={iterations} 
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setIterations(parseInt(e.target.value))} 
              title="Number of Iterations"
            />
          </div>
          <button 
            onClick={runSimulation} 
            disabled={loading}
            className="execute-button"
          >
            {loading ? 'RUNNING VM...' : 'EXECUTE SIMULATION'}
          </button>

          <HardwareTelemetry metrics={metricsHistory} currentStep={currentStep} />

          <InstructionDebugger instructions={program} />

          <VectorRegisterMonitor 
            vRegs={vHistory && vHistory[currentStep] ? vHistory[currentStep] : []} 
            sRegs={sHistory && sHistory[currentStep] ? sHistory[currentStep] : []} 
          />

          {history && history.length > 0 && (
            <div className="slider-container">
              <label htmlFor="step-slider">STEP: {currentStep} | TIME: {getTimeElapsed()}</label>
              <input 
                id="step-slider"
                type="range" 
                min="0" 
                max={history.length - 1} 
                className="cray-slider"
                value={currentStep} 
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCurrentStep(parseInt(e.target.value))} 
                title="Simulation Step"
              />
            </div>
          )}
        </div>

        <div className="chart-container">
          <Line 
            data={chartData} 
            options={{ 
              responsive: true, 
              scales: { 
                y: { min: range.min, max: range.max, grid: { color: '#333' } },
                x: { grid: { color: '#333' } }
              },
              animation: { duration: 0 }
            }} 
          />
          <BlastVisualizer data={history && history[currentStep] ? history[currentStep] : initialData} />
          
          {simTemplate === 'CFD' && (
            <CFDVisualizer data={history && history[currentStep] ? history[currentStep] : initialData} />
          )}
          
          {(simTemplate === 'BLAST' || simTemplate === 'FALLOUT') && (
            <div className="map-wrapper">
              <MapContainer center={location} zoom={12} className="leaflet-container-sim">
                <ChangeView center={location} />
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                />
                
                {simTemplate === 'BLAST' && (
                  <>
                    <Circle 
                      center={location} 
                      radius={getDynamicBlastRadius()} 
                      pathOptions={{ color: 'yellow', fillColor: 'yellow', fillOpacity: 0.2 }} 
                    />
                    <Circle 
                      center={location} 
                      radius={getDynamicBlastRadius() * 0.4} 
                      pathOptions={{ color: 'red', fillColor: 'red', fillOpacity: 0.4 }} 
                    />
                  </>
                )}

                {simTemplate === 'FALLOUT' && (history && history[currentStep] ? history[currentStep] : initialData).map((val, idx) => {
                  if (val <= 0.1) return null;
                  const row = Math.floor(idx / 8);
                  const col = idx % 8;
                  // Grid size in degrees (~1km per 0.01 deg)
                  const lat = location[0] + (row - 4) * 0.01;
                  const lon = location[1] + (col - 4) * 0.01;
                  return (
                    <Circle
                      key={idx}
                      center={[lat, lon]}
                      radius={500}
                      pathOptions={{
                        color: 'purple',
                        fillColor: 'purple',
                        fillOpacity: Math.min(val / 100, 0.8),
                        stroke: false
                      }}
                    />
                  );
                })}
              </MapContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
