import * as THREE from 'three'

// ---------- Singmaster 记号 ----------
// 六大面层 + 中间层 M/E/S + 整体旋转 x/y/z + 小写双层
// angle 为「绕该轴 +90° 的倍数」，从轴正方向看逆时针为正；故从正对面看的顺时针为 -1
const FACES = {
  U: { axis: 'y', layer: 1, angle: -1 },
  D: { axis: 'y', layer: -1, angle: 1 },
  R: { axis: 'x', layer: 1, angle: -1 },
  L: { axis: 'x', layer: -1, angle: 1 },
  F: { axis: 'z', layer: 1, angle: -1 },
  B: { axis: 'z', layer: -1, angle: 1 },
  M: { axis: 'x', layer: 0, angle: 1 },   // 与 L 方向一致
  E: { axis: 'y', layer: 0, angle: 1 },   // 与 D 方向一致
  S: { axis: 'z', layer: 0, angle: -1 },  // 与 F 方向一致
  x: { axis: 'x', layer: 'all', angle: -1 }, // 与 R 方向一致
  y: { axis: 'y', layer: 'all', angle: -1 }, // 与 U 方向一致
  z: { axis: 'z', layer: 'all', angle: -1 }  // 与 F 方向一致
}
const DOUBLE_LAYER = { r: 'R', l: 'L', u: 'U', d: 'D', f: 'F', b: 'B' }

const COLORS = { R: 0xc41e3a, L: 0xff5800, U: 0xf6f6f0, D: 0xffd400, F: 0x009c58, B: 0x0051ba }
const DARK = 0x1b2029
const GAP = 1.02
const SIZE = 0.96

function parseToken(token) {
  const m = /^([A-Za-z])(['2]?)$/.exec(token)
  if (!m) return null
  const face = m[1]
  const suffix = m[2]
  let spec = FACES[face]
  let layers = null
  if (spec) {
    layers = spec.layer
  } else if (DOUBLE_LAYER[face]) {
    spec = FACES[DOUBLE_LAYER[face]]
    layers = [spec.layer, 0]
  } else return null
  let angle = spec.angle
  if (suffix === "'") angle = -angle
  if (suffix === '2') angle *= 2
  return { axis: spec.axis, layers, angle: angle * Math.PI / 2, token }
}

// 把公式字符串展开成 token 数组，支持 ( ... ) 与 ( ... )2
export function expandFormula(text) {
  const out = []
  let i = 0
  while (i < text.length) {
    if (/\s/.test(text[i])) { i++; continue }
    if (text[i] === '(') {
      const end = text.indexOf(')', i)
      if (end < 0) break
      const inner = expandFormula(text.slice(i + 1, end))
      let repeat = 1
      let j = end + 1
      if (text[j] === '2') { repeat = 2; j++ }
      for (let k = 0; k < repeat; k++) out.push(...inner)
      i = j
    } else if (text[i] === ')') {
      i++
    } else {
      const m = /^([A-Za-z])(['2]?)/.exec(text.slice(i))
      if (!m) { i++; continue }
      out.push(m[0])
      i += m[0].length
    }
  }
  return out
}

function inverseToken(token) {
  if (token.endsWith('2')) return token
  if (token.endsWith("'")) return token[0]
  return token + "'"
}

function material(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.04 })
}

export function createCubeScene(args) {
  const [canvas, callbacks] = args
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0d1420)

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100)
  camera.position.set(5.4, 5.0, 7.0)
  camera.lookAt(0, 0, 0)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  scene.add(new THREE.AmbientLight(0xffffff, 1.25))
  const key = new THREE.DirectionalLight(0xffffff, 2.1)
  key.position.set(6, 10, 8)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  scene.add(key)
  const fill = new THREE.DirectionalLight(0x9fc4ff, 0.7)
  fill.position.set(-7, 3, -6)
  scene.add(fill)

  // 观察视角独立成一层，拖拽只转视角，不影响魔方自身的坐标语义
  const viewGroup = new THREE.Group()
  scene.add(viewGroup)
  const cubeGroup = new THREE.Group()
  viewGroup.add(cubeGroup)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -2.2
  floor.receiveShadow = true
  scene.add(floor)

  const boxGeo = new THREE.BoxGeometry(SIZE, SIZE, SIZE)
  const edgeGeo = new THREE.EdgesGeometry(boxGeo)
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x090c12, transparent: true, opacity: 0.85 })
  const darkMat = material(DARK)
  const colorMats = {}
  for (const k of Object.keys(COLORS)) colorMats[k] = material(COLORS[k])

  let cubies = []
  function buildCubies() {
    for (const c of cubies) cubeGroup.remove(c)
    cubies = []
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue
          const mats = [
            x === 1 ? colorMats.R : darkMat,
            x === -1 ? colorMats.L : darkMat,
            y === 1 ? colorMats.U : darkMat,
            y === -1 ? colorMats.D : darkMat,
            z === 1 ? colorMats.F : darkMat,
            z === -1 ? colorMats.B : darkMat
          ]
          const m = new THREE.Mesh(boxGeo, mats)
          m.position.set(x * GAP, y * GAP, z * GAP)
          m.castShadow = true
          m.receiveShadow = true
          m.userData.coord = { x, y, z }
          m.add(new THREE.LineSegments(edgeGeo, edgeMat))
          cubeGroup.add(m)
          cubies.push(m)
        }
      }
    }
  }
  buildCubies()

  let queue = []
  let active = null
  let lastMove = ''
  let history = []
  let stepDuration = 260

  function onMove(token, index) {
    if (callbacks.onMove) callbacks.onMove(token, index)
  }
  function onIdle() {
    if (callbacks.onIdle) callbacks.onIdle()
  }

  function processQueue() {
    if (active || queue.length === 0) { if (!active) onIdle(); return }
    const job = queue.shift()
    const p = parseToken(job.token)
    if (!p) { processQueue(); return }
    const pivot = new THREE.Group()
    cubeGroup.add(pivot)
    const parts = cubies.filter((c) => {
      const v = c.userData.coord[p.axis]
      if (p.layers === 'all') return true
      if (Array.isArray(p.layers)) return p.layers.includes(v)
      return v === p.layers
    })
    for (const c of parts) pivot.attach(c)
    active = {
      pivot, parts, axis: p.axis, angle: p.angle, token: job.token,
      index: job.index === undefined ? -1 : job.index,
      record: job.record !== false,
      start: performance.now()
    }
    onMove(job.token, active.index)
  }

  function finishMove() {
    const { pivot, parts, axis, angle, token } = active
    pivot.rotation[axis] = angle
    for (const c of parts) cubeGroup.attach(c)
    cubeGroup.remove(pivot)
    for (const c of parts) {
      const q = c.quaternion
      q.normalize()
      const coord = {
        x: Math.max(-1, Math.min(1, Math.round(c.position.x / GAP))),
        y: Math.max(-1, Math.min(1, Math.round(c.position.y / GAP))),
        z: Math.max(-1, Math.min(1, Math.round(c.position.z / GAP)))
      }
      c.userData.coord = coord
      c.position.set(coord.x * GAP, coord.y * GAP, coord.z * GAP)
    }
    if (active.record) history.push(token)
    lastMove = token
    active = null
    processQueue()
  }

  // ---------- 视角拖拽 ----------
  let dragging = false
  let lastX = 0
  let lastY = 0
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return
    viewGroup.rotation.y += (e.clientX - lastX) * 0.008
    viewGroup.rotation.x = Math.max(-1.2, Math.min(1.2, viewGroup.rotation.x + (e.clientY - lastY) * 0.008))
    lastX = e.clientX
    lastY = e.clientY
  })
  const stopDrag = () => { dragging = false }
  canvas.addEventListener('pointerup', stopDrag)
  canvas.addEventListener('pointercancel', stopDrag)

  function resize() {
    const w = canvas.clientWidth || 600
    const h = canvas.clientHeight || 600
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', resize)
  resize()

  const clock = new THREE.Clock()
  function animate() {
    clock.getDelta()
    if (active) {
      const t = Math.min(1, (performance.now() - active.start) / stepDuration)
      const eased = 1 - Math.pow(1 - t, 3)
      active.pivot.rotation[active.axis] = active.angle * eased
      if (t >= 1) finishMove()
    }
    renderer.render(scene, camera)
    requestAnimationFrame(animate)
  }
  animate()

  const api = {
    rotate(token) {
      queue.push({ token, index: -1 })
      processQueue()
    },
    play(tokens) {
      const list = Array.isArray(tokens) ? tokens : expandFormula(String(tokens))
      queue.push(...list.map((token, index) => ({ token, index })))
      processQueue()
    },
    reset() {
      if (active) {
        cubeGroup.remove(active.pivot)
        active = null
      }
      queue = []
      history = []
      lastMove = ''
      viewGroup.rotation.set(0, 0, 0)
      buildCubies()
      onIdle()
    },
    scramble() {
      const faces = ['U', 'D', 'L', 'R', 'F', 'B']
      const suffixes = ['', "'", '2']
      const list = []
      for (let i = 0; i < 20; i++) {
        list.push(faces[Math.floor(Math.random() * faces.length)] + suffixes[Math.floor(Math.random() * 3)])
      }
      api.play(list)
    },
    undo() {
      if (active || history.length === 0) return
      const token = history.pop()
      queue.unshift({ token: inverseToken(token), index: -1, record: false })
      processQueue()
    },
    setSpeed(ms) {
      stepDuration = Math.max(80, Math.min(900, Number(ms) || 260))
    },
    debug() {
      const hash = cubies
        .map((c) => {
          const d = c.userData.coord
          const q = c.quaternion
          return `${d.x}${d.y}${d.z}:${q.x.toFixed(2)},${q.y.toFixed(2)},${q.z.toFixed(2)},${q.w.toFixed(2)}`
        })
        .sort()
        .join('|')
      return {
        busy: !!active,
        queue: queue.length,
        lastMove,
        moves: history.length,
        count: cubies.length,
        hash
      }
    }
  }
  window.__cubeScene = api
  return api
}
