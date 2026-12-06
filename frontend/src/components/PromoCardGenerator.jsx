/**
 * Archivo: frontend/src/components/PromoCardGenerator.jsx
 * Qué es: Creador de imagen promocional
 * Para qué sirve: Dibuja la tarjeta vertical estilo Anexo B con la foto del ciclista (ajustable con zoom y posición), su categoría y su dorsal oficial.
 */

import { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, RotateCcw, ShieldAlert } from 'lucide-react';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawImageCover(ctx, img, x, y, w, h, focusX = 0.5, focusY = 0.25, zoom = 1) {
  const scale = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = x + (w - dw) * focusX;
  const dy = y + (h - dh) * focusY;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function splitNameLines(fullName) {
  const words = String(fullName || '').trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return [words[0] || 'CICLISTA'];
  if (words.length === 2) return [words[0], words[1]];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function createKeyedLogoCanvas(img) {
  const off = document.createElement('canvas');
  off.width = img.width;
  off.height = img.height;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0);
  const frame = octx.getImageData(0, 0, off.width, off.height);
  const d = frame.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const greenDom = g - Math.max(r, b);
    if (g > 75 && greenDom > 22) {
      if (greenDom > 65) {
        d[i + 3] = 0;
      } else {
        const factor = 1 - (greenDom - 22) / 43;
        d[i + 3] = Math.round(d[i + 3] * factor);
        d[i + 1] = Math.min(g, Math.max(r, b));
      }
    }
  }
  octx.putImageData(frame, 0, 0);
  return off;
}

/**
 * Generador de plantilla promocional vertical (1080x1350) estilo Anexo B
 * (atardecer/arcos de Izúcar, acentos rojo/negro/dorado, foto a la izquierda y dorsal metálico).
 * Solo habilitado cuando la inscripción está confirmada y tiene dorsal definitivo (CP-17).
 */
export default function PromoCardGenerator({ inscripcion }) {
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [photoSrc, setPhotoSrc] = useState(null);
  const [nombreDeportivo, setNombreDeportivo] = useState(inscripcion?.participante || '');
  const [autorizaFoto, setAutorizaFoto] = useState(true);
  const [focusX, setFocusX] = useState(0.5);
  const [focusY, setFocusY] = useState(0.2);
  const [zoom, setZoom] = useState(1);

  const habilitada = Boolean(
    inscripcion?.promocional_habilitada &&
      inscripcion?.codigo_dorsal &&
      ['dorsal_asignado', 'kit_entregado'].includes(inscripcion?.estado_inscripcion)
  );

  useEffect(() => {
    setNombreDeportivo(inscripcion?.participante || '');
  }, [inscripcion]);

  useEffect(() => {
    if (!habilitada) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;

    async function drawPoster() {
      const cyclistPath = photoSrc && autorizaFoto ? photoSrc : '/assets/demo-cyclist.jpg';
      const [bgImg, cyclistImg, logoImg] = await Promise.all([
        loadImage('/assets/promo-bg.jpg'),
        loadImage(cyclistPath),
        loadImage('/assets/event-logo.jpg'),
      ]);
      if (cancelled) return;

      // 1. Fondo panorámico del Anexo B
      if (bgImg) {
        drawImageCover(ctx, bgImg, 0, 0, W, H, 0.5, 0.5, 1);
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#090A0D');
        grad.addColorStop(1, '#3B0A0A');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Sutil velo oscuro a la derecha para asegurar contraste del texto
      const rightOverlay = ctx.createLinearGradient(420, 0, W, 0);
      rightOverlay.addColorStop(0, 'rgba(0,0,0,0)');
      rightOverlay.addColorStop(0.5, 'rgba(12,14,18,0.28)');
      rightOverlay.addColorStop(1, 'rgba(12,14,18,0.52)');
      ctx.fillStyle = rightOverlay;
      ctx.fillRect(0, 0, W, H);

      // 2. Retrato del ciclista en marco deportivo angulado a la izquierda
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 8;
      ctx.shadowOffsetY = 10;

      ctx.beginPath();
      ctx.moveTo(28, 170);
      ctx.lineTo(485, 225);
      ctx.lineTo(510, 1140);
      ctx.lineTo(28, 1215);
      ctx.closePath();
      ctx.fillStyle = '#111318';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(28, 170);
      ctx.lineTo(485, 225);
      ctx.lineTo(510, 1140);
      ctx.lineTo(28, 1215);
      ctx.closePath();
      ctx.clip();

      if (cyclistImg) {
        drawImageCover(ctx, cyclistImg, 28, 170, 482, 1045, focusX, focusY, zoom);
      } else {
        ctx.fillStyle = '#1e222b';
        ctx.fillRect(28, 170, 482, 1045);
      }
      ctx.restore();

      // Borde rojo + dorado del marco del ciclista
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(28, 170);
      ctx.lineTo(485, 225);
      ctx.lineTo(510, 1140);
      ctx.lineTo(28, 1215);
      ctx.closePath();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();

      // 3. Logotipo oficial del evento arriba a la derecha
      if (logoImg) {
        const keyedLogo = createKeyedLogoCanvas(logoImg);
        const logoW = 450;
        const logoH = (keyedLogo.height / keyedLogo.width) * logoW;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(keyedLogo, 775 - logoW / 2, 215 - logoH / 2, logoW, logoH);
        ctx.restore();
      }

      // 4. Cinta blanca inclinada con el NOMBRE DEL PARTICIPANTE
      const nameLines = splitNameLines(nombreDeportivo || inscripcion.participante);
      ctx.save();
      ctx.translate(775, 515);
      ctx.rotate(-0.06);

      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      const bannerH = nameLines.length > 1 ? 168 : 112;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-265, -bannerH / 2 + 8);
      ctx.lineTo(270, -bannerH / 2 - 4);
      ctx.lineTo(252, bannerH / 2 - 6);
      ctx.lineTo(-278, bannerH / 2 + 8);
      ctx.closePath();
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#0B0D10';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (nameLines.length > 1) {
        ctx.font = 'italic 900 54px "Segoe UI", sans-serif';
        ctx.fillText(nameLines[0], 0, -28, 490);
        ctx.font = 'italic 900 62px "Segoe UI", sans-serif';
        ctx.fillText(nameLines[1], 0, 32, 490);
      } else {
        ctx.font = 'italic 900 62px "Segoe UI", sans-serif';
        ctx.fillText(nameLines[0], 0, 2, 490);
      }
      ctx.restore();

      // 5. Etiqueta CATEGORÍA (negra + cinta roja)
      ctx.save();
      ctx.translate(775, 680);
      ctx.rotate(-0.045);

      ctx.fillStyle = '#111318';
      ctx.fillRect(-130, -48, 260, 38);
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 22px "Segoe UI", sans-serif';
      ctx.fillText('CATEGORÍA', 0, -28);

      ctx.fillStyle = '#C81E1E';
      ctx.beginPath();
      ctx.moveTo(-245, -6);
      ctx.lineTo(255, -14);
      ctx.lineTo(240, 48);
      ctx.lineTo(-258, 54);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic 900 32px "Segoe UI", sans-serif';
      ctx.fillText(String(inscripcion.categoria || '').toUpperCase(), 0, 22, 455);
      ctx.restore();

      // 6. Placa metálica del DORSAL OFICIAL
      ctx.save();
      ctx.translate(775, 845);
      ctx.rotate(-0.045);

      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;

      const pw = 370;
      const ph = 158;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#C81E1E';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 14);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      // Franja roja superior de la placa
      ctx.fillStyle = '#C81E1E';
      ctx.fillRect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, 38);

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 24px "Segoe UI", sans-serif';
      ctx.fillText('DORSAL', 0, -ph / 2 + 25);

      // Remaches metálicos en esquinas
      for (const [rx, ry] of [
        [-pw / 2 + 20, -ph / 2 + 20],
        [pw / 2 - 20, -ph / 2 + 20],
        [-pw / 2 + 20, ph / 2 - 20],
        [pw / 2 - 20, ph / 2 - 20],
      ]) {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(rx, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#0B0D10';
      ctx.font = 'italic 900 84px "Segoe UI", sans-serif';
      ctx.fillText(inscripcion.codigo_dorsal, 0, 24, pw - 36);
      ctx.restore();

      // 7. Pie informativo inferior derecho (Pista 40 KM + Fecha + Sede)
      ctx.save();
      ctx.textAlign = 'left';

      // Icono montaña + ciclista estilizado
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(770, 1045);
      ctx.lineTo(815, 1005);
      ctx.lineTo(845, 1032);
      ctx.lineTo(885, 995);
      ctx.lineTo(935, 1045);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic 900 32px "Segoe UI", sans-serif';
      ctx.fillText('PISTA', 665, 1040);

      ctx.fillStyle = '#FACC15';
      ctx.font = 'italic 900 72px "Segoe UI", sans-serif';
      ctx.fillText(`${Number(inscripcion.evento?.distancia_km || 40)} KM`, 665, 1112);

      // Fecha y sede en blanco/dorado
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 22px "Segoe UI", sans-serif';
      const fechaTexto = String(inscripcion.evento?.fecha || '29 DE NOVIEMBRE DE 2026').toUpperCase();
      const sedeTexto = String(inscripcion.evento?.sede || 'ZÓCALO DE IZÚCAR').toUpperCase();
      ctx.fillText(`📅 ${fechaTexto}`, 560, 1175);
      ctx.fillText(`📍 ${sedeTexto}`, 560, 1212);

      ctx.fillStyle = '#D4AF37';
      ctx.font = '700 18px "Segoe UI", sans-serif';
      ctx.fillText(
        `2.º RETO BIKE IZÚCAR 2026 · ${inscripcion.modalidad?.toUpperCase()} · FOLIO ${inscripcion.folio}`,
        560,
        1275
      );
      ctx.restore();
    }

    drawPoster();
    return () => {
      cancelled = true;
    };
  }, [habilitada, inscripcion, photoSrc, nombreDeportivo, autorizaFoto, focusX, focusY, zoom]);

  if (!habilitada) {
    return (
      <div className="alert alert-warn" style={{ marginTop: '1rem' }}>
        <ShieldAlert size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
        <strong>Imagen promocional bloqueada:</strong> Por regla del evento, la tarjeta promocional con dorsal
        definitivo solo puede generarse cuando la inscripción está confirmada y tiene dorsal asignado.
      </div>
    );
  }

  function resetFraming() {
    setFocusX(0.5);
    setFocusY(0.2);
    setZoom(1);
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoSrc(reader.result);
      resetFraming();
    };
    reader.readAsDataURL(file);
  }

  function handlePointerDown(e) {
    dragRef.current = { x: e.clientX, y: e.clientY, startFx: focusX, startFy: focusY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const clamp = (v) => Math.max(0, Math.min(1, v));
    setFocusX(clamp(dragRef.current.startFx - dx / 180));
    setFocusY(clamp(dragRef.current.startFy - dy / 180));
  }

  function handlePointerUp() {
    dragRef.current = null;
  }

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `promo-${inscripcion.folio}-${inscripcion.codigo_dorsal}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  return (
    <div className="card" style={{ marginTop: '1rem', borderTop: '4px solid var(--gold)' }}>
      <h3 style={{ marginTop: 0 }}>
        <ImageIcon size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />
        Tarjeta Promocional Personalizada (Estilo Anexo B)
      </h3>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="field">
            <label htmlFor="promo-nombre">Nombre o nombre deportivo en tarjeta</label>
            <input
              id="promo-nombre"
              value={nombreDeportivo}
              onChange={(e) => setNombreDeportivo(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="promo-foto">Fotografía del ciclista (opcional: si no subes, usa foto demo)</label>
            <input id="promo-foto" type="file" accept="image/*" onChange={handleFileChange} />
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid var(--border)', borderRadius: 8, padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.84rem' }}>Encuadre de fotografía (o arrastra sobre la vista)</strong>
              <button type="button" className="btn btn-sm btn-outline" onClick={resetFraming}>
                <RotateCcw size={13} /> Centrar
              </button>
            </div>

            <label style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
              Posición horizontal ({Math.round(focusX * 100)}%)
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={focusX}
                onChange={(e) => setFocusX(Number(e.target.value))}
              />
            </label>

            <label style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
              Posición vertical ({Math.round(focusY * 100)}%)
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={focusY}
                onChange={(e) => setFocusY(Number(e.target.value))}
              />
            </label>

            <label style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
              Zoom ({zoom.toFixed(2)}×)
              <input
                type="range"
                min="1"
                max="2.5"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </label>
          </div>

          {photoSrc && (
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setPhotoSrc(null);
                resetFraming();
              }}
            >
              Volver a fotografía de demostración
            </button>
          )}

          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.86rem' }}>
            <input
              type="checkbox"
              checked={autorizaFoto}
              onChange={(e) => setAutorizaFoto(e.target.checked)}
            />
            Autorizo el uso de mi fotografía para componer esta imagen promocional.
          </label>

          <button type="button" className="btn btn-primary" onClick={handleDownload}>
            <Download size={16} /> Descargar imagen PNG (1080×1350)
          </button>
        </div>

        <div style={{ textAlign: 'center' }}>
          <canvas
            ref={canvasRef}
            width={1080}
            height={1350}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title="Arrastra para ajustar el encuadre de la foto"
            style={{
              width: '100%',
              maxWidth: 360,
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
              cursor: 'grab',
              touchAction: 'none',
            }}
          />
          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.35rem' }}>
            Tip: puedes arrastrar la vista previa para mover tu foto dentro del marco.
          </div>
        </div>
      </div>
    </div>
  );
}
