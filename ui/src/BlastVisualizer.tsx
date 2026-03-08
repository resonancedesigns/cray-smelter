import React, { useRef, useEffect } from 'react';

interface BlastVisualizerProps {
  data: number[];
}

export const BlastVisualizer: React.FC<BlastVisualizerProps> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Create a radial "blast" representation of the 1D data
    // We map the 64 data points to concentric rings or a cross-section
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = Math.min(width, height) / 2 - 10;

    data.forEach((temp, i) => {
      // Normalize temp for color (0-100)
      const intensity = Math.min(Math.max(temp / 100, 0), 1);
      
      // Color mapping: Black -> Red -> Orange -> Yellow -> White
      let r = 0, g = 0, b = 0;
      if (intensity > 0) {
        r = Math.min(255, intensity * 510);
        g = Math.min(255, Math.max(0, intensity * 510 - 255));
        b = Math.min(255, Math.max(0, intensity * 765 - 510));
      }

      ctx.beginPath();
      const radius = (i / data.length) * maxRadius;
      const nextRadius = ((i + 1) / data.length) * maxRadius;
      
      ctx.arc(centerX, centerY, (radius + nextRadius) / 2, 0, Math.PI * 2);
      ctx.lineWidth = (maxRadius / data.length) + 1;
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.stroke();
    });

    // Add some "glow" effect to the core if hot
    const coreTemp = data[32] || 0;
    if (coreTemp > 50) {
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxRadius);
        gradient.addColorStop(0, `rgba(255, 100, 0, ${coreTemp / 400})`);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
    }

  }, [data]);

  return (
    <div className="blast-container">
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={400} 
        className="blast-canvas"
      />
      <div className="blast-label">THERMAL RADIANCE MAP</div>
    </div>
  );
};
