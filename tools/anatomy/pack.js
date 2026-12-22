// Thins the sculpted meshes out, packs them small and writes src/20a_kcmesh.js.
// usage: NODE_PATH=<where meshoptimizer is> node pack.js <dir of .bin files from sculpt> <out.js>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { MeshoptSimplifier: S, MeshoptEncoder: E } = require('meshoptimizer');
const T = { skull: 15000, jaw: 3600, brain: 30000, ribs: 13000, girdle: 3000, vert: 1500, pelvis: 4500, bone: 500, heart: 9000, lungL: 3000, lungR: 3000, liver: 2200, stomach: 1800, kidney: 800, gut: 11000, vessels: 3200, trunk: 1600 };
(async () => {
  await S.ready; await E.ready; const dir = process.argv[2], head = [], chunks = []; let off = 0, tv = 0, tt = 0;
  for (const n in T) {
    const b = fs.readFileSync(path.join(dir, n + '.bin')), nv = b.readInt32LE(0), ni = b.readInt32LE(4);
    const P = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + 8 + nv * 32)), I = new Uint32Array(b.buffer.slice(b.byteOffset + 8 + nv * 32, b.byteOffset + 8 + nv * 32 + ni * 4));
    let [ix] = S.simplify(I, P, 8, T[n] * 3, 0.02, []);
    const [map, uniq] = E.reorderMesh(ix = new Uint32Array(ix), true, true); // (rewrites ix in place)
    const V = new Float32Array(uniq * 8); for (let i = 0; i < nv; i++) { const m = map[i]; if (m !== 0xffffffff) for (let k = 0; k < 8; k++) V[m * 8 + k] = P[i * 8 + k]; }
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < uniq; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], V[i * 8 + k]); hi[k] = Math.max(hi[k], V[i * 8 + k]); }
    if (uniq > 65535) throw new Error(n + ' has too many points');
    // each kind of number on its own, as the difference from the one before: squeezes far better
    const N = uniq, ch = 9, out = Buffer.alloc(N * 3 * 2 + N * 4 + ix.length * 2); let o = 0; const zz = (d, w) => { d &= w; return d > w >> 1 ? ((w + 1 - d) << 1) - 1 : d << 1; };
    const w16 = (f, cnt, get) => { let p = 0; const a = []; for (let i = 0; i < cnt; i++) { const q = get(i), e = zz(q - p, 65535); p = q; a.push(e); } for (const e of a) out[o++] = e & 255; for (const e of a) out[o++] = e >> 8; };
    const w8 = (get) => { let p = 0; for (let i = 0; i < N; i++) { const q = get(i) & 255; out[o++] = zz(q - p, 255) & 255; p = q; } };
    for (let k = 0; k < 3; k++) w16(0, N, (i) => Math.round((V[i * 8 + k] - lo[k]) / (hi[k] - lo[k]) * 16383));
    const oct = (i) => { let x = V[i * 8 + 3], y = V[i * 8 + 4], z = V[i * 8 + 5]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; } return [Math.round(x * 127), Math.round(y * 127)]; };
    w8((i) => oct(i)[0]); w8((i) => oct(i)[1]); w8((i) => Math.round(Math.min(1, V[i * 8 + 6]) * 255)); w8((i) => Math.round(Math.min(1, V[i * 8 + 7]) * 255)); w16(0, ix.length, (i) => ix[i]);
    chunks.push(out.subarray(0, o)); head.push([n, N, ix.length, off, lo.concat(hi).map((x) => +x.toFixed(5))]); off += o; tv += N; tt += ix.length / 3; void ch;
  }
  const raw = Buffer.concat(chunks), z = zlib.deflateRawSync(raw, { level: 9 });
  fs.writeFileSync(process.argv[3], '// The kill camera\'s anatomy as solid models: made by tools/anatomy (sculpt.c, then pack.js). Do not edit by hand.\nconst KC_MESH = { head: ' + JSON.stringify(head) + ',\n  size: ' + raw.length + ', data: \'' + z.toString('base64') + '\' };\n');
  console.log(tv, 'points', tt, 'triangles', raw.length, '->', z.length, 'bytes');
})();
