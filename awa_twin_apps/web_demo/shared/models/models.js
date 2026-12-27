// The beamline's pieces in 3D (make.py builds the files, README.md tells how). `piece(T, "quadrupole", root)` resolves to a
// three.js group in metres: x along the beam, y up, z towards the viewer, the piece's middle at 0. T is three.js (beam3d/
// three.js will do: no loader of its own is needed). `rest`, where given, is called
// between two pieces of work and may take a pause. `apart(group, t)` takes it apart, t from 0 to 1; `open(group, true)`
// cuts it open, where it can be cut.

const files = new Map();
const ARRAY = { 5120: Int8Array, 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array };

// Where the files are once more, compressed: `export.py`'s `_packed()` fills it in
const PACKED = "";

async function read(url) {
  const small = PACKED && "DecompressionStream" in globalThis, r = await fetch(small ? new URL(`${PACKED}${url.split("/").pop()}.pack`, import.meta.url) : url);
  if (!r.ok) throw new Error(`the model ${url} did not load (${r.status})`);
  const b = await (small ? new Response(r.body.pipeThrough(new DecompressionStream("gzip"))) : r).arrayBuffer(), n = new DataView(b).getUint32(12, true);
  return { doc: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), bin: b, from: 28 + n };
}

export async function piece(T, name, root = "./", rest = () => {}) {
  const url = `${root}${name}.glb`;
  if (!files.has(url)) { const p = read(url); p.catch(() => files.delete(url)); files.set(url, p); }
  const { doc, bin, from } = await files.get(url), all = new T.Group();
  const values = (i) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], A = ARRAY[a.componentType], n = a.type === "VEC3" ? 3 : 1;
    const step = (v.byteStride || n * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT, raw = new A(bin, from + v.byteOffset, v.byteLength / A.BYTES_PER_ELEMENT);
    if (n === 1) return raw;
    const out = new Float32Array(a.count * 3), k = a.componentType === 5123 ? 65535 : 127;
    for (let q = 0; q < a.count; q++) for (let c = 0; c < 3; c++) out[q * 3 + c] = raw[q * step + c] / k;
    return out;
  };
  const materials = doc.materials.map((m) => { const p = m.pbrMetallicRoughness, e = new T.MeshStandardMaterial({ metalness: p.metallicFactor, roughness: p.roughnessFactor }); e.color.setRGB(...p.baseColorFactor.slice(0, 3)); e.name = m.name; return e; });
  all.name = name;
  for (const n of doc.nodes) {
    const g = new T.Group(), inner = new T.Group(); g.name = n.name; g.userData = n.extras; g.visible = n.extras.show !== "cut";
    inner.position.set(...n.translation); inner.scale.set(...n.scale); g.add(inner); all.add(g);
    for (const p of doc.meshes[n.mesh].primitives) {
      await rest();
      const q = new T.BufferGeometry();
      q.setAttribute("position", new T.BufferAttribute(values(p.attributes.POSITION), 3)); q.setAttribute("normal", new T.BufferAttribute(values(p.attributes.NORMAL), 3)); q.setIndex(new T.BufferAttribute(values(p.indices), 1));
      const m = new T.Mesh(q, materials[p.material]); m.castShadow = m.receiveShadow = true; inner.add(m);
    }
  }
  return all;
}

export function apart(group, t) { for (const g of group.children) if (g.userData.apart) g.position.set(...g.userData.apart.map((v) => v * t)); }

export function open(group, yes) { for (const g of group.children) if (g.userData.show) g.visible = (g.userData.show === "cut") === yes; }
