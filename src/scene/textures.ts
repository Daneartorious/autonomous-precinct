import * as THREE from 'three';

function makeCanvasTexture(
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Brushed dark-slate interlocking tactical deck plates with rivets & subtle cyan circuit seams.
 */
export function createCyberDeckFloorTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#182236';
    ctx.fillRect(0, 0, s, s);

    const tile = s / 2;
    const tones = ['#1a253b', '#162033', '#1c2840', '#172136'];

    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const x = gx * tile;
        const y = gy * tile;
        ctx.fillStyle = tones[(gy * 2 + gx) % tones.length];
        ctx.fillRect(x, y, tile, tile);

        // Brushed steel horizontal micro-grain
        ctx.fillStyle = 'rgba(180, 210, 255, 0.03)';
        for (let line = 4; line < tile; line += 6) {
          ctx.fillRect(x + 6, y + line, tile - 12, 1.5);
        }

        // Chamfered inner plate panel
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 14, y + 14, tile - 28, tile - 28);

        // Corner titanium rivets
        ctx.fillStyle = '#33486b';
        for (const [rx, ry] of [
          [x + 22, y + 22],
          [x + tile - 22, y + 22],
          [x + 22, y + tile - 22],
          [x + tile - 22, y + tile - 22],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dark recessed grout seam
        ctx.strokeStyle = '#0a0f1a';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, tile, tile);
      }
    }
  });
}

/**
 * Industrial gunmetal diamond-plate flooring with subtle amber caution accents (Armory).
 */
export function createArmoryGrateTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#23202a';
    ctx.fillRect(0, 0, s, s);

    // Subtle alternating metallic tread diamonds
    const step = 32;
    ctx.fillStyle = 'rgba(255, 190, 100, 0.09)';
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        ctx.save();
        ctx.translate(x + step / 2, y + step / 2);
        ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-7, -2, 14, 4);
        ctx.restore();
      }
    }

    // Heavy steel grid seams
    ctx.strokeStyle = '#110f17';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, s, s);
    ctx.strokeRect(0, 0, s / 2, s / 2);
    ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);

    // Amber corner tactical ticks
    ctx.fillStyle = 'rgba(255, 158, 0, 0.45)';
    ctx.fillRect(8, 8, 22, 4);
    ctx.fillRect(8, 8, 4, 22);
  });
}

/**
 * Clean clinical teal-slate ceramic tiles with emerald medical micro-grout (Medbay).
 */
export function createMedbayTileTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#1d323b';
    ctx.fillRect(0, 0, s, s);

    const step = s / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#243e4a' : '#1e3640';
        ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
        // Subtle glossy tile highlight
        ctx.fillStyle = 'rgba(180, 255, 230, 0.06)';
        ctx.fillRect(x * step + 6, y * step + 6, step - 12, 8);
      }
    }

    // Crisp clinical emerald grout grid
    ctx.strokeStyle = 'rgba(0, 255, 157, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(s, i * step);
      ctx.stroke();
    }
  });
}

/**
 * Rich synthwave woven dark plum-violet acoustic lounge carpet with magenta/gold micro-threads.
 */
export function createLoungeCarpetTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#251b38';
    ctx.fillRect(0, 0, s, s);

    // Fine woven fabric cross-hatch
    for (let y = 0; y < s; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(255, 42, 133, 0.08)' : 'rgba(252, 238, 10, 0.04)';
      ctx.fillRect(0, y, s, 2);
    }
    for (let x = 0; x < s; x += 12) {
      ctx.fillStyle = 'rgba(157, 78, 221, 0.09)';
      ctx.fillRect(x, 0, 2, s);
    }

    // Geometric art-deco cyberpunk carpet inlays
    ctx.strokeStyle = 'rgba(252, 238, 10, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, s - 40, s - 40);
    ctx.strokeStyle = 'rgba(255, 42, 133, 0.16)';
    ctx.strokeRect(36, 36, s - 72, s - 72);
  });
}

/**
 * Reinforced Hangar tarmac slab with subtle brushed concrete texture and yellow/black hazard trim.
 */
export function createHangarConcreteTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#1b202b';
    ctx.fillRect(0, 0, s, s);

    // Concrete speckle grain
    for (let i = 0; i < 650; i++) {
      const x = (i * 137 + 19) % s;
      const y = (i * 211 + 43) % s;
      const alpha = (i % 5) * 0.015 + 0.02;
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
      ctx.fillRect(x, y, 3, 3);
    }

    // Expansion concrete joints
    ctx.strokeStyle = '#0e1118';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, s, s);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2);
    ctx.lineTo(s, s / 2);
    ctx.stroke();
  });
}

/**
 * High-contrast diagonal Cyber Yellow & Black hazard stripe texture (for Hangar pad & trim).
 */
export function createHazardStripeTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(256, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#12151e';
    ctx.fillRect(0, 0, s, s);

    ctx.fillStyle = '#FCEE0A';
    const stripeW = 32;
    for (let i = -s; i < s * 2; i += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + stripeW, 0);
      ctx.lineTo(i + stripeW - s, s);
      ctx.lineTo(i - s, s);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/**
 * Architectural cyberpunk interior wall composite panel texture with rivets & recessed bands.
 */
export function createCyberWallPanelTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#1c263b';
    ctx.fillRect(0, 0, s, s);

    // Upper & lower composite architectural band
    ctx.fillStyle = '#24314a';
    ctx.fillRect(0, 0, s, s * 0.22);
    ctx.fillStyle = '#141c2d';
    ctx.fillRect(0, s * 0.82, s, s * 0.18);

    // Vertical panel joints
    ctx.strokeStyle = '#0d1320';
    ctx.lineWidth = 4;
    for (let x = 0; x <= s; x += s / 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, s);
      ctx.stroke();
    }

    // Horizontal recessed reveal groove
    ctx.fillStyle = '#00F0FF';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(0, s * 0.22, s, 4);
    ctx.globalAlpha = 1;

    // Subtle maintenance hatch stencil
    ctx.strokeStyle = 'rgba(252, 238, 10, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, s * 0.34, s / 4 - 48, s * 0.36);
  });
}

/**
 * Procedural Carbon-Fiber & Armored Panel Texture applied part-by-part to MaxTac Operatives!
 */
export function createOperativeArmorTexture(
  baseHex: string,
  secondaryHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  return makeCanvasTexture(256, 2, 2, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    // Carbon-fiber diagonal micro-weave
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let y = 0; y < s; y += 8) {
      for (let x = 0; x < s; x += 8) {
        if ((x + y) % 16 === 0) {
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }

    // Layered secondary armor sub-plate
    ctx.fillStyle = secondaryHex;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(14, 14, s - 28, s * 0.36);
    ctx.fillRect(14, s * 0.58, s - 28, s * 0.28);
    ctx.globalAlpha = 1;

    // Tactical beveled seams
    ctx.strokeStyle = 'rgba(5, 8, 15, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, s - 20, s - 20);

    // Micro neon NCPD chevron accent band
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(20, s * 0.51, s - 40, 5);
    ctx.globalAlpha = 1;
  });
}

/**
 * Brushed cybernetic titanium-chrome texture for Kael's heavy arms & tactical weapon steel.
 */
export function createBrushedMetalTexture(baseHex = '#7c8ba6'): THREE.CanvasTexture {
  return makeCanvasTexture(256, 1, 1, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(10,15,28,0.12)';
      ctx.fillRect(0, y, s, 1.5);
    }

    // Panel bolts
    ctx.strokeStyle = 'rgba(12, 18, 30, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, s - 24, s - 24);
  });
}

/**
 * Skyscraper exterior brutalist concrete & illuminated office window band texture
 * for the lower tower shaft descending beneath the MaxTac Penthouse HQ.
 */
export function createTowerFacadeTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  return makeCanvasTexture(512, repeatX, repeatY, (ctx, s) => {
    ctx.fillStyle = '#0e1424';
    ctx.fillRect(0, 0, s, s);

    // Horizontal floor slab ledges
    const floors = 8;
    const fh = s / floors;
    for (let f = 0; f < floors; f++) {
      const y = f * fh;
      ctx.fillStyle = '#182238';
      ctx.fillRect(0, y, s, 10);

      // Recessed dark glazing band
      ctx.fillStyle = '#080c17';
      ctx.fillRect(0, y + 12, s, fh - 16);

      // Lit Cyberpunk office windows (varied cyan, amber, magenta, dark)
      const cols = 12;
      const cw = s / cols;
      for (let c = 0; c < cols; c++) {
        const hash = (f * 31 + c * 17) % 11;
        if (hash < 4) {
          ctx.fillStyle =
            hash === 0
              ? 'rgba(0, 240, 255, 0.52)'
              : hash === 1
                ? 'rgba(252, 238, 10, 0.42)'
                : hash === 2
                  ? 'rgba(255, 158, 0, 0.38)'
                  : 'rgba(255, 42, 133, 0.32)';
          ctx.fillRect(c * cw + 6, y + 16, cw - 12, fh - 26);
        }
      }
    }

    // Vertical brutalist concrete ribs
    ctx.fillStyle = '#151e32';
    for (let x = 0; x < s; x += s / 4) {
      ctx.fillRect(x, 0, 14, s);
    }
  });
}

/**
 * Soft radial volumetric cloud puff texture for high-altitude Night City smog & cloud decks.
 */
export function createSoftCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(130, 175, 240, 0.55)');
    grad.addColorStop(0.45, 'rgba(72, 105, 175, 0.28)');
    grad.addColorStop(0.8, 'rgba(42, 32, 84, 0.1)');
    grad.addColorStop(1, 'rgba(10, 14, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
