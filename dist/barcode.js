// Lightweight EAN-13/EAN-8 / UPC-A fallback for browsers without BarcodeDetector.
(function (root) {
  const L = [
    '0001101',
    '0011001',
    '0010011',
    '0111101',
    '0100011',
    '0110001',
    '0101111',
    '0111011',
    '0110111',
    '0001011',
  ];
  const G = L.map((x) =>
    x
      .split('')
      .reverse()
      .map((v) => (v === '1' ? '0' : '1'))
      .join(''),
  );
  const R = L.map((x) =>
    x
      .split('')
      .map((v) => (v === '1' ? '0' : '1'))
      .join(''),
  );
  const parity = [
    'LLLLLL',
    'LLGLGG',
    'LLGGLG',
    'LLGGGL',
    'LGLLGG',
    'LGGLLG',
    'LGGGLL',
    'LGLGLG',
    'LGLGGL',
    'LGGLGL',
  ];
  function decodeBits(bits) {
    for (const s of [bits, bits.split('').reverse().join('')]) {
      let a = '',
        b = '',
        p = '';
      if (
        s.length === 95 &&
        s.startsWith('101') &&
        s.slice(45, 50) === '01010' &&
        s.endsWith('101')
      ) {
        for (let i = 3; i < 45; i += 7) {
          const x = s.slice(i, i + 7),
            l = L.indexOf(x),
            g = G.indexOf(x);
          if (l < 0 && g < 0) break;
          a += l >= 0 ? l : g;
          p += l >= 0 ? 'L' : 'G';
        }
        for (let i = 50; i < 92; i += 7) {
          const r = R.indexOf(s.slice(i, i + 7));
          if (r < 0) break;
          b += r;
        }
        const first = parity.indexOf(p);
        if (a.length === 6 && b.length === 6 && first >= 0) {
          const code = first + a + b;
          if (root.Core.validBarcode(code))
            return code[0] === '0' ? code.slice(1) : code;
        }
      } else if (
        s.length === 67 &&
        s.startsWith('101') &&
        s.slice(31, 36) === '01010' &&
        s.endsWith('101')
      ) {
        for (let i = 3; i < 31; i += 7) {
          const x = L.indexOf(s.slice(i, i + 7));
          if (x < 0) break;
          a += x;
        }
        for (let i = 36; i < 64; i += 7) {
          const x = R.indexOf(s.slice(i, i + 7));
          if (x < 0) break;
          b += x;
        }
        if (a.length === 4 && b.length === 4 && root.Core.validBarcode(a + b))
          return a + b;
      }
    }
    return null;
  }
  function decodeLine(values) {
    const min = Math.min(...values),
      max = Math.max(...values);
    if (max - min < 50) return null;
    const threshold = (min + max) / 2;
    const bits = values.map((v) => (v < threshold ? 1 : 0));
    const code = decodeRuns(bits);
    if (code) return code;
    // An unevenly lit label can have whites darker than the global midpoint.
    // Interpolate the local black/white midpoint across the row and retry.
    const block = 40;
    const levels = [];
    for (let i = 0; i < values.length; i += block) {
      const sample = values.slice(i, i + block);
      const low = Math.min(...sample),
        high = Math.max(...sample);
      levels.push(high - low < 22 ? null : (high + low) / 2);
    }
    for (let i = 0; i < values.length; i++) {
      const pos = i / block - 0.5;
      const left = Math.floor(pos),
        mix = pos - left;
      const a = levels[left] ?? levels[left + 1] ?? threshold;
      const b = levels[left + 1] ?? a;
      bits[i] = values[i] < a + mix * (b - a) ? 1 : 0;
    }
    return decodeRuns(bits);
  }
  function decodeRuns(bits) {
    const runs = [];
    let start = 0;
    for (let i = 1; i <= bits.length; i++) {
      if (i === bits.length || bits[i] !== bits[start]) {
        runs.push({ v: bits[start], start, end: i });
        start = i;
      }
    }
    for (let i = 0; i < runs.length - 42; i++) {
      if (runs[i].v !== 1) continue;
      const guard = runs.slice(i, i + 3).map((r) => r.end - r.start),
        module = guard.reduce((a, b) => a + b, 0) / 3;
      if (
        module < 1.15 ||
        guard.some((w) => Math.abs(w - module) > module * 0.6)
      )
        continue;
      for (const [count, n] of [
        [59, 95],
        [43, 67],
      ]) {
        const end = runs[i + count - 1];
        if (!end || end.v !== 1) continue;
        const width = end.end - runs[i].start,
          u = width / n;
        if (Math.abs(u - module) > module * 0.5) continue;
        let sampled = '';
        for (let j = 0; j < n; j++)
          sampled +=
            bits[
              Math.min(
                bits.length - 1,
                Math.floor(runs[i].start + (j + 0.5) * u),
              )
            ];
        const decoded = decodeBits(sampled);
        if (decoded) return decoded;
        let rounded = '';
        for (const run of runs.slice(i, i + count)) {
          const len = Math.round((run.end - run.start) / u);
          if (len < 1 || len > 4) {
            rounded = '';
            break;
          }
          rounded += String(run.v).repeat(len);
        }
        if (rounded.length === n) {
          const decoded = decodeBits(rounded);
          if (decoded) return decoded;
        }
      }
    }
    return null;
  }
  // Match the centred object-fit:cover preview, including its digital zoom.
  // Include the quiet zones beside the guide and a little vertical padding.
  function frameRegion(vw, vh, bw, bh, zoom) {
    const scale = Math.max(bw / vw, bh / vh) * zoom;
    const width = bw / scale,
      height = (bh / scale) * 0.6;
    return { x: (vw - width) / 2, y: (vh - height) / 2, width, height };
  }
  function capture(video, canvas, zoom) {
    const {
      videoWidth: vw,
      videoHeight: vh,
      clientWidth: bw,
      clientHeight: bh,
    } = video;
    if (video.readyState < 2 || !vw || !vh || !bw || !bh) return false;
    const rect = frameRegion(vw, vh, bw, bh, zoom);
    const w = Math.min(1440, Math.max(600, Math.round(rect.width)));
    const h = Math.round((w * rect.height) / rect.width);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, rect.x, rect.y, rect.width, rect.height, 0, 0, w, h);
    return true;
  }
  function scanFrame(canvas) {
    const { width: w, height: h } = canvas;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const values = new Uint8Array(w);
    for (const fraction of [0.5, 0.43, 0.57, 0.33, 0.67, 0.23, 0.77]) {
      const y = Math.floor(h * fraction);
      const data = c.getImageData(0, y, w, 1).data;
      for (let x = 0; x < w; x++)
        values[x] =
          data[x * 4] * 0.299 +
          data[x * 4 + 1] * 0.587 +
          data[x * 4 + 2] * 0.114;
      const code = decodeLine(values);
      if (code) return code;
    }
    return null;
  }
  const api = { decodeBits, decodeLine, frameRegion, capture, scanFrame };
  if (typeof module !== 'undefined') module.exports = api;
  else root.BarcodeFallback = api;
})(globalThis);
