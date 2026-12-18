import { useEffect, useRef } from 'react';
import type { WordFrequency } from '../../types/analytics';

interface WordCloudCanvasProps {
  words: WordFrequency[];
  isDark?: boolean;
  onWordClick?: (word: string) => void;
  onRegisterExport?: (key: string, getter: () => string | null) => void;
}

const DARK_PALETTE = [
  '#25D366',
  '#34d399',
  '#38bdf8',
  '#818cf8',
  '#f472b6',
  '#fbbf24',
  '#2dd4bf',
  '#a78bfa',
];

const LIGHT_PALETTE = [
  '#059669',
  '#0284c7',
  '#4f46e5',
  '#db2777',
  '#d97706',
  '#0d9488',
  '#7c3aed',
  '#16a34a',
];

interface PlacedBox {
  x: number;
  y: number;
  w: number;
  h: number;
  word: string;
}

export function WordCloudCanvas({
  words,
  isDark = true,
  onWordClick,
  onRegisterExport,
}: WordCloudCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const placedRef = useRef<PlacedBox[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (onRegisterExport) {
      onRegisterExport('WordCloud', () => canvas.toDataURL('image/png'));
    }

    const dpr = window.devicePixelRatio || 1;
    const width = 680;
    const height = 380;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.fillStyle = isDark ? '#0f1620' : '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (words.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Not enough words to generate a word cloud.', width / 2, height / 2);
      placedRef.current = [];
      return;
    }

    const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
    const maxFreq = words[0].frequency;
    const minFreq = words[words.length - 1].frequency;
    const spread = Math.max(1, maxFreq - minFreq);
    const placed: PlacedBox[] = [];
    const cx = width / 2;
    const cy = height / 2;

    const overlaps = (a: PlacedBox, b: PlacedBox) =>
      !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h);

    for (let i = 0; i < Math.min(words.length, 90); i++) {
      const item = words[i];
      const norm = (item.frequency - minFreq) / spread;
      const fontSize = Math.round(13 + Math.pow(norm, 0.65) * 38);
      ctx.font = `${norm > 0.5 ? 700 : 500} ${fontSize}px Inter, system-ui, sans-serif`;
      const metrics = ctx.measureText(item.word);
      const textW = metrics.width + 8;
      const textH = fontSize * 1.1;

      let placedOk = false;
      for (let step = 0; step < 500; step++) {
        const angle = step * 0.28;
        const radius = 2.4 * angle;
        const x = cx + Math.cos(angle) * radius * 1.45 - textW / 2;
        const y = cy + Math.sin(angle) * radius * 0.9 - textH / 2;

        if (x < 8 || y < 8 || x + textW > width - 8 || y + textH > height - 8) {
          continue;
        }

        const candidate: PlacedBox = { x, y, w: textW, h: textH, word: item.word };
        let collides = false;
        for (let j = 0; j < placed.length; j++) {
          if (overlaps(candidate, placed[j])) {
            collides = true;
            break;
          }
        }

        if (!collides) {
          placed.push(candidate);
          ctx.fillStyle = palette[i % palette.length];
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';
          ctx.fillText(item.word, x + 4, y + 2);
          placedOk = true;
          break;
        }
      }
      if (!placedOk && placed.length > 65) break;
    }

    placedRef.current = placed;
  }, [words, isDark, onRegisterExport]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onWordClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = 680 / rect.width;
    const scaleY = 380 / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const hit = placedRef.current.find(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
    );
    if (hit) {
      onWordClick(hit.word);
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="h-auto w-full cursor-pointer rounded-lg"
      title="Click any word to search for it in Message Explorer"
    />
  );
}
