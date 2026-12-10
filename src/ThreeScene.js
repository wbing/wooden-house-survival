import * as THREE from 'three'

const rand = (min, max) => min + Math.random() * (max - min)

function makeMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...options })
}

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

// ---------- 程序化木纹 ----------

function finishTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeWoodTexture(base, grain, vertical = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 128, 256)
  ctx.lineWidth = 1
  for (let i = 0; i < 36; i++) {
    ctx.strokeStyle = grain
    ctx.globalAlpha = rand(0.06, 0.24)
    ctx.beginPath()
    if (vertical) {
      const x = (i / 36) * 128 + rand(-2, 2)
      ctx.moveTo(x, 0)
      for (let y = 0; y <= 256; y += 16) ctx.lineTo(x + Math.sin(y / 40 + i) * 2.2 + rand(-1, 1), y)
    } else {
      const y = (i / 36) * 256 + rand(-2, 2)
      ctx.moveTo(0, y)
      for (let x = 0; x <= 128; x += 16) ctx.lineTo(x, y + Math.sin(x / 26 + i) * 2.2 + rand(-1, 1))
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 0.28
  ctx.strokeStyle = grain
  for (let k = 0; k < 3; k++) {
    const x = rand(12, 116)
    const y = rand(12, 244)
    for (let r = 2; r < 11; r += 3) {
      ctx.beginPath()
      ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  return finishTexture(canvas)
}

function makeShingleTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#6f4a30'
  ctx.fillRect(0, 0, 256, 256)
  for (let row = 0; row < 8; row++) {
    const y = row * 32
    ctx.fillStyle = row % 2 ? '#8b5f3d' : '#795034'
    ctx.fillRect(0, y, 256, 30)
    ctx.strokeStyle = '#3b271c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, y + 30)
    ctx.lineTo(256, y + 30)
    ctx.stroke()
    for (let col = 0; col < 4; col++) {
      const x = (col + (row % 2 ? 0.5 : 0)) * 64
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + 30)
      ctx.stroke()
    }
  }
  return finishTexture(canvas, 2, 1)
}

const logTex = makeWoodTexture('#9b6b44', '#5a3923', true)
const plankTex = makeWoodTexture('#a9764b', '#674129', false)
const shingleTex = makeShingleTexture()
const logMat = makeMaterial(0xffffff, { map: logTex })
const plankMat = makeMaterial(0xffffff, { map: plankTex })
const shingleMat = makeMaterial(0xffffff, { map: shingleTex })

// ---------- 木屋 ----------

function createCabin() {
  const group = new THREE.Group()
  const darkWood = makeMaterial(0x513722)
  const stoneMat = makeMaterial(0x6d7580)
  const snowMat = makeMaterial(0xe8f2fb)

  // 石基
  for (let i = 0; i < 12; i++) {
    const s = mesh(new THREE.DodecahedronGeometry(rand(0.28, 0.42), 0), stoneMat)
    s.position.set(Math.cos(i / 12 * Math.PI * 2) * 2.5, 0.16, Math.sin(i / 12 * Math.PI * 2) * 2.1)
    group.add(s)
  }

  // 原木墙体：每层一根横木，正面留出门口
  const body = new THREE.Group()
  const makeLog = (length, x, y, z, alongZ) => {
    const log = mesh(new THREE.CylinderGeometry(0.24, 0.24, length, 10), logMat)
    if (alongZ) log.rotation.x = Math.PI / 2
    else log.rotation.z = Math.PI / 2
    log.position.set(x, y, z)
    return log
  }
  for (let row = 0; row < 7; row++) {
    const y = 0.42 + row * 0.44
    if (row < 4) {
      body.add(makeLog(1.82, -1.67, y, 2.2, false))
      body.add(makeLog(1.82, 1.67, y, 2.2, false))
    } else {
      body.add(makeLog(5.1, 0, y, 2.2, false))
    }
    body.add(makeLog(5.1, 0, y, -2.2, false))
    body.add(makeLog(4.5, -2.5, y, 0, true))
    body.add(makeLog(4.5, 2.5, y, 0, true))
  }
  // 角柱
  for (const x of [-2.52, 2.52]) {
    for (const z of [-2.22, 2.22]) {
      const post = mesh(new THREE.CylinderGeometry(0.27, 0.29, 3.45, 10), darkWood)
      post.position.set(x, 1.72, z)
      body.add(post)
    }
  }
  group.add(body)

  // 木门：竖木板 + 门框 + 铁把手
  const door = new THREE.Group()
  for (let i = 0; i < 5; i++) {
    const p = mesh(new THREE.BoxGeometry(0.19, 1.82, 0.11), plankMat)
    p.position.set(-0.4 + i * 0.2, 0.94, 2.31)
    door.add(p)
  }
  for (const x of [-0.56, 0.56]) {
    const frame = mesh(new THREE.BoxGeometry(0.14, 2.05, 0.18), darkWood)
    frame.position.set(x, 1.02, 2.35)
    door.add(frame)
  }
  const lintel = mesh(new THREE.BoxGeometry(1.3, 0.15, 0.2), darkWood)
  lintel.position.set(0, 2.02, 2.35)
  door.add(lintel)
  const handle = mesh(new THREE.SphereGeometry(0.07, 8, 6), makeMaterial(0x8d8d93, { metalness: 0.6 }))
  handle.position.set(0.36, 0.95, 2.42)
  door.add(handle)
  group.add(door)

  // 窗户：暖光 + 木框 + 十字格
  const windowMat = makeMaterial(0xf6c36a, { emissive: 0x9a5f18, emissiveIntensity: 0.4 })
  for (const x of [-1.62, 1.62]) {
    const pane = mesh(new THREE.BoxGeometry(0.86, 0.78, 0.08), windowMat)
    pane.position.set(x, 2.25, 2.34)
    group.add(pane)
    for (const dx of [-0.48, 0.48]) {
      const bar = mesh(new THREE.BoxGeometry(0.1, 0.9, 0.14), darkWood)
      bar.position.set(x + dx, 2.25, 2.38)
      group.add(bar)
    }
    for (const dy of [-0.44, 0.44]) {
      const bar = mesh(new THREE.BoxGeometry(1.04, 0.1, 0.14), darkWood)
      bar.position.set(x, 2.25 + dy, 2.38)
      group.add(bar)
    }
    const crossV = mesh(new THREE.BoxGeometry(0.07, 0.78, 0.13), darkWood)
    crossV.position.set(x, 2.25, 2.39)
    group.add(crossV)
    const crossH = mesh(new THREE.BoxGeometry(0.86, 0.07, 0.13), darkWood)
    crossH.position.set(x, 2.25, 2.39)
    group.add(crossH)
  }

  // 双坡木瓦屋顶 + 积雪 + 屋脊
  const slope = Math.atan2(1.45, 2.6)
  for (const side of [1, -1]) {
    const roof = mesh(new THREE.BoxGeometry(5.9, 0.16, 3.05), shingleMat)
    roof.rotation.x = side * slope
    roof.position.set(0, 3.92, side * 1.3)
    group.add(roof)
    const snow = mesh(new THREE.BoxGeometry(5.7, 0.08, 1.75), snowMat)
    snow.rotation.x = side * slope
    snow.position.set(0, 4.03, side * 0.86)
    group.add(snow)
    const eave = mesh(new THREE.CylinderGeometry(0.09, 0.09, 5.9, 8), darkWood)
    eave.rotation.z = Math.PI / 2
    eave.position.set(0, 3.2, side * 2.66)
    group.add(eave)
  }
  const ridge = mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.1, 8), darkWood)
  ridge.rotation.z = Math.PI / 2
  ridge.position.set(0, 4.68, 0)
  group.add(ridge)

  // 石砌烟囱
  for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.BoxGeometry(0.66, 0.3, 0.66), stoneMat)
    b.position.set(1.35, 4.9 + i * 0.3, -0.85)
    b.rotation.y = i * 0.12
    group.add(b)
  }
  const chimneySnow = mesh(new THREE.BoxGeometry(0.74, 0.09, 0.74), snowMat)
  chimneySnow.position.set(1.35, 6.38, -0.85)
  group.add(chimneySnow)

  // Lv.2 木栅栏：削尖的原木
  const walls = new THREE.Group()
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2
    const x = Math.cos(a) * 6.8
    const z = Math.sin(a) * 6.1
    const post = mesh(new THREE.CylinderGeometry(0.2, 0.24, 2.2, 8), logMat)
    post.position.set(x, 1.1, z)
    walls.add(post)
    const tip = mesh(new THREE.ConeGeometry(0.21, 0.42, 8), logMat)
    tip.position.set(x, 2.4, z)
    walls.add(tip)
  }
  walls.visible = false
  group.add(walls)

  // Lv.3 箭塔：木柱 + 平台 + 木瓦顶
  const tower = new THREE.Group()
  for (const x of [-5.0, -4.4]) {
    for (const z of [-5.0, -4.4]) {
      const post = mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.2, 8), logMat)
      post.position.set(x, 2.1, z)
      tower.add(post)
    }
  }
  for (let i = 0; i < 4; i++) {
    const board = mesh(new THREE.BoxGeometry(1.5, 0.14, 0.34), plankMat)
    board.position.set(-4.7, 4.18, -4.9 + i * 0.38)
    tower.add(board)
  }
  const towerRoof = mesh(new THREE.ConeGeometry(1.5, 1.2, 4), shingleMat)
  towerRoof.position.set(-4.7, 4.95, -4.7)
  towerRoof.rotation.y = Math.PI / 4
  tower.add(towerRoof)
  const towerSnow = mesh(new THREE.ConeGeometry(1.35, 0.5, 4), snowMat)
  towerSnow.position.set(-4.7, 5.45, -4.7)
  towerSnow.rotation.y = Math.PI / 4
  tower.add(towerSnow)
  tower.visible = false
  group.add(tower)

  return { group, walls, tower, windowMat }
}

function createCampfire() {
  const group = new THREE.Group()
  const stoneMat = makeMaterial(0x69727b)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const s = mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat)
    s.position.set(Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9)
    group.add(s)
  }
  for (let i = 0; i < 3; i++) {
    const l = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6), logMat)
    l.rotation.z = Math.PI / 2
    l.rotation.y = (i / 3) * Math.PI
    l.position.y = 0.25
    group.add(l)
  }
  const flame = mesh(
    new THREE.ConeGeometry(0.45, 1.3, 8),
    new THREE.MeshBasicMaterial({ color: 0xffa33c, transparent: true, opacity: 0.92 })
  )
  flame.position.y = 0.9
  group.add(flame)
  const glow = new THREE.PointLight(0xffa33c, 12, 14, 2)
  glow.position.y = 1.2
  group.add(glow)
  group.visible = false
  return { group, flame, glow }
}

// ---------- 角色与工具 ----------

function createToolHandle(length, mat) {
  const h = mesh(new THREE.CylinderGeometry(0.045, 0.055, length, 8), mat)
  h.position.y = -length / 2
  return h
}

function createAxe(handleMat, metalMat) {
  const g = new THREE.Group()
  g.add(createToolHandle(0.78, handleMat))
  const head = mesh(new THREE.BoxGeometry(0.15, 0.22, 0.1), metalMat)
  head.position.set(0.02, -0.7, 0)
  g.add(head)
  const blade = mesh(new THREE.BoxGeometry(0.26, 0.2, 0.045), metalMat)
  blade.position.set(0.19, -0.7, 0)
  g.add(blade)
  return g
}

function createPickaxe(handleMat, metalMat) {
  const g = new THREE.Group()
  g.add(createToolHandle(0.84, handleMat))
  const bar = mesh(new THREE.BoxGeometry(0.46, 0.08, 0.08), metalMat)
  bar.position.y = -0.78
  g.add(bar)
  for (const side of [-1, 1]) {
    const tip = mesh(new THREE.ConeGeometry(0.075, 0.22, 6), metalMat)
    tip.rotation.z = side * Math.PI / 2
    tip.position.set(side * 0.32, -0.78, 0)
    g.add(tip)
  }
  return g
}

function createSpear(handleMat, metalMat) {
  const g = new THREE.Group()
  const shaft = mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.45, 8), handleMat)
  shaft.position.y = -0.62
  g.add(shaft)
  const tip = mesh(new THREE.ConeGeometry(0.09, 0.34, 8), metalMat)
  tip.position.y = -1.5
  tip.rotation.x = Math.PI
  g.add(tip)
  return g
}

function createPlayer() {
  const group = new THREE.Group()
  const coat = makeMaterial(0x2f5d92)
  const coatDark = makeMaterial(0x244a75)
  const coatLight = makeMaterial(0x4b79a9)
  const skin = makeMaterial(0xf0c9a0)
  const skinShade = makeMaterial(0xd9a37c)
  const blush = makeMaterial(0xe3a085)
  const hair = makeMaterial(0x3b2617)
  const pants = makeMaterial(0x2b3a52)
  const boot = makeMaterial(0x3b2b20)
  const bootDark = makeMaterial(0x1d1712)
  const lace = makeMaterial(0xdcc8a0)
  const scarf = makeMaterial(0xb5483b)
  const scarfDark = makeMaterial(0x8f372d)
  const white = makeMaterial(0xf6f3ec)
  const eye = makeMaterial(0x25252c)
  const handleMat = makeMaterial(0x6b4a32)
  const metalMat = makeMaterial(0xaab4bd, { metalness: 0.65, roughness: 0.35 })

  // 外套：躯干、下摆、腰带、翻领、围巾、纽扣与口袋
  group.add(mesh(new THREE.CapsuleGeometry(0.32, 0.58, 4, 12), coat, 0, 1.25, 0))
  group.add(mesh(new THREE.CylinderGeometry(0.31, 0.43, 0.32, 12), coatDark, 0, 0.82, 0))
  group.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 12), bootDark, 0, 0.95, 0))
  group.add(mesh(new THREE.BoxGeometry(0.13, 0.1, 0.045), metalMat, 0, 0.95, 0.348))
  for (const s of [-1, 1]) {
    const lapel = mesh(new THREE.BoxGeometry(0.13, 0.32, 0.05), coatLight, s * 0.14, 1.58, 0.30)
    lapel.rotation.z = s * 0.26
    group.add(lapel)
  }
  group.add(mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.16, 12), scarf, 0, 1.66, 0))
  const scarfTail = mesh(new THREE.BoxGeometry(0.14, 0.32, 0.06), scarfDark, 0.17, 1.47, 0.30)
  scarfTail.rotation.z = -0.16
  group.add(scarfTail)
  for (let i = 0; i < 4; i++) {
    group.add(mesh(new THREE.SphereGeometry(0.032, 8, 6), metalMat, 0, 1.42 - i * 0.15, 0.33))
  }
  for (const s of [-1, 1]) {
    group.add(mesh(new THREE.BoxGeometry(0.15, 0.15, 0.04), coatDark, s * 0.19, 1.09, 0.29))
  }

  // 面孔：肤色头颅、耳朵、眼白、瞳孔、眉毛、脸颊、鼻子与嘴
  group.add(mesh(new THREE.SphereGeometry(0.3, 20, 16), skin, 0, 1.92, 0))
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.075, 10, 8), skin, s * 0.29, 1.9, 0)
    ear.scale.set(0.7, 1.1, 0.8)
    group.add(ear)
    const eyeWhite = mesh(new THREE.SphereGeometry(0.056, 10, 8), white, s * 0.115, 1.965, 0.305)
    eyeWhite.scale.set(1.05, 0.9, 0.55)
    group.add(eyeWhite)
    group.add(mesh(new THREE.SphereGeometry(0.027, 10, 8), eye, s * 0.115, 1.965, 0.338))
    const brow = mesh(new THREE.BoxGeometry(0.13, 0.022, 0.03), hair, s * 0.115, 2.035, 0.285)
    brow.rotation.z = s * 0.12
    group.add(brow)
    const cheek = mesh(new THREE.SphereGeometry(0.04, 8, 6), blush, s * 0.2, 1.865, 0.295)
    cheek.scale.set(1, 0.6, 0.35)
    group.add(cheek)
  }
  const nose = mesh(new THREE.ConeGeometry(0.052, 0.13, 8), skinShade, 0, 1.885, 0.32)
  nose.rotation.x = Math.PI / 2
  group.add(nose)
  group.add(mesh(new THREE.BoxGeometry(0.1, 0.016, 0.02), skinShade, 0, 1.795, 0.28))

  // 头发：头顶发盖、后发、额前刘海与两侧鬓角；兜帽垂在脑后露出面容
  group.add(mesh(new THREE.SphereGeometry(0.312, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.44), hair, 0, 1.93, 0))
  const backHair = mesh(new THREE.SphereGeometry(0.24, 14, 10), hair, 0, 1.76, -0.16)
  backHair.scale.set(1.2, 1.25, 0.75)
  group.add(backHair)
  for (const [x, y, z, r] of [[-0.15, 2.055, 0.235, 0.095], [0, 2.07, 0.245, 0.1], [0.15, 2.055, 0.235, 0.095]]) {
    const bang = mesh(new THREE.SphereGeometry(r, 10, 8), hair, x, y, z)
    bang.scale.set(1.15, 0.6, 0.7)
    group.add(bang)
  }
  for (const s of [-1, 1]) {
    const sideHair = mesh(new THREE.SphereGeometry(0.085, 10, 8), hair, s * 0.255, 1.87, 0.13)
    sideHair.scale.set(0.6, 1.3, 0.9)
    group.add(sideHair)
  }
  const hood = mesh(new THREE.SphereGeometry(0.26, 14, 10), coatDark, 0, 1.72, -0.29)
  hood.scale.set(1.3, 1.25, 0.8)
  group.add(hood)

  const makeArm = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.42, 1.55, 0)
    pivot.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.5, 10), coat, 0, -0.25, 0))
    pivot.add(mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.09, 10), coatLight, 0, -0.48, 0))
    pivot.add(mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.42, 10), coatDark, 0, -0.68, 0))
    pivot.add(mesh(new THREE.CylinderGeometry(0.095, 0.09, 0.09, 10), coatLight, 0, -0.86, 0))
    pivot.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), skin, 0, -0.94, 0))
    group.add(pivot)
    return pivot
  }
  const leftArm = makeArm(-1)
  const rightArm = makeArm(1)

  const makeLeg = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.18, 0.88, 0)
    pivot.add(mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.5, 10), pants, 0, -0.25, 0))
    pivot.add(mesh(new THREE.SphereGeometry(0.115, 10, 8), pants, 0, -0.5, 0))
    pivot.add(mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 10), pants, 0, -0.68, 0))
    // 靴子：靴筒、靴面、鞋头、鞋底与三道鞋带
    pivot.add(mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.24, 10), boot, 0, -0.76, 0))
    pivot.add(mesh(new THREE.BoxGeometry(0.26, 0.13, 0.34), boot, 0, -0.855, 0.07))
    const toe = mesh(new THREE.SphereGeometry(0.13, 12, 8), boot, 0, -0.835, 0.215)
    toe.scale.set(1, 0.75, 1.1)
    pivot.add(toe)
    pivot.add(mesh(new THREE.BoxGeometry(0.28, 0.055, 0.42), bootDark, 0, -0.925, 0.07))
    for (let i = 0; i < 3; i++) {
      pivot.add(mesh(new THREE.BoxGeometry(0.15, 0.018, 0.03), lace, 0, -0.77 - i * 0.04, 0.16 + i * 0.012))
    }
    group.add(pivot)
    return pivot
  }
  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  group.add(mesh(new THREE.BoxGeometry(0.56, 0.64, 0.3), makeMaterial(0x7a5234), 0, 1.28, -0.38))
  group.add(mesh(new THREE.BoxGeometry(0.58, 0.18, 0.34), makeMaterial(0x5d3f29), 0, 1.56, -0.39))
  const bedroll = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), makeMaterial(0x8c7355), 0, 0.96, -0.5)
  bedroll.rotation.z = Math.PI / 2
  group.add(bedroll)
  for (const s of [-1, 1]) {
    const strap = mesh(new THREE.BoxGeometry(0.06, 0.5, 0.04), makeMaterial(0x5d3f29), s * 0.2, 1.4, 0.29)
    strap.rotation.z = s * 0.12
    group.add(strap)
  }

  const toolAnchor = new THREE.Group()
  toolAnchor.position.set(0, -0.94, 0)
  toolAnchor.rotation.x = -Math.PI / 2
  rightArm.add(toolAnchor)
  const tools = {
    axe: createAxe(handleMat, metalMat),
    pickaxe: createPickaxe(handleMat, metalMat),
    spear: createSpear(handleMat, metalMat)
  }
  for (const key of Object.keys(tools)) {
    tools[key].visible = false
    toolAnchor.add(tools[key])
  }

  group.userData = { leftArm, rightArm, leftLeg, rightLeg, tools, currentTool: null }
  group.traverse((o) => { if (o.isMesh) o.castShadow = true })
  return group
}

// ---------- 环境物件 ----------

function createTree(x, z) {
  const group = new THREE.Group()
  const trunk = mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7), logMat)
  trunk.position.y = 0.9
  group.add(trunk)
  for (let i = 0; i < 3; i++) {
    const foliage = mesh(new THREE.ConeGeometry(1.3 - i * 0.22, 1.8, 8), makeMaterial(0x2f6b57))
    foliage.position.y = 1.9 + i * 0.9
    group.add(foliage)
    const snow = mesh(new THREE.ConeGeometry(1.05 - i * 0.2, 0.5, 8), makeMaterial(0xe6f0f8))
    snow.position.y = 2.7 + i * 0.9
    group.add(snow)
  }
  group.position.set(x, 0, z)
  return group
}

function createRock(x, z) {
  const group = new THREE.Group()
  const r = mesh(new THREE.DodecahedronGeometry(0.75, 0), makeMaterial(0x7b8793))
  r.position.y = 0.55
  r.rotation.set(rand(0, 1), rand(0, 3), rand(0, 1))
  group.add(r)
  const snow = mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), makeMaterial(0xe6f0f8))
  snow.position.y = 1.0
  snow.scale.y = 0.28
  group.add(snow)
  group.position.set(x, 0, z)
  return group
}

function createBush(x, z) {
  const group = new THREE.Group()
  const stem = mesh(new THREE.SphereGeometry(0.65, 10, 8), makeMaterial(0x3f6b48))
  stem.position.y = 0.55
  group.add(stem)
  const berryMat = makeMaterial(0xc7434f, { emissive: 0x5c1018, emissiveIntensity: 0.3 })
  for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.SphereGeometry(0.13, 8, 6), berryMat)
    b.position.set(rand(-0.45, 0.45), rand(0.45, 0.9), rand(-0.45, 0.45))
    group.add(b)
  }
  group.position.set(x, 0, z)
  return group
}

function createWater(x, z) {
  const group = new THREE.Group()
  const pool = mesh(
    new THREE.CircleGeometry(2.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x6fb6d6, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.9 })
  )
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.04
  group.add(pool)
  const ice = mesh(new THREE.RingGeometry(2.05, 2.35, 32), makeMaterial(0xe6f0f8))
  ice.rotation.x = -Math.PI / 2
  ice.position.y = 0.05
  group.add(ice)
  group.position.set(x, 0, z)
  return group
}

function createAnimal(x, z, kind) {
  const group = new THREE.Group()
  const color = kind === 'deer' ? 0x9b6c43 : 0xd9d2c4
  const body = mesh(new THREE.CapsuleGeometry(0.35, 0.7, 4, 8), makeMaterial(color))
  body.rotation.z = Math.PI / 2
  body.position.y = 0.65
  group.add(body)
  const head = mesh(new THREE.SphereGeometry(0.28, 10, 8), makeMaterial(color))
  head.position.set(0.65, 0.9, 0)
  group.add(head)
  const legMat = makeMaterial(0x5f4632)
  for (const [lx, lz] of [[-0.4, 0.22], [-0.4, -0.22], [0.4, 0.22], [0.4, -0.22]]) {
    const leg = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 6), legMat)
    leg.position.set(lx, 0.28, lz)
    group.add(leg)
  }
  if (kind === 'deer') {
    const hornMat = makeMaterial(0x6b5238)
    for (const side of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.08, 0.5, 5), hornMat)
      horn.position.set(0.65, 1.35, side * 0.15)
      horn.rotation.z = side * 0.35
      group.add(horn)
    }
  }
  group.position.set(x, 0, z)
  return group
}

function createSnow() {
  const count = 700
  const positions = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = rand(-45, 45)
    positions[i * 3 + 1] = rand(0, 30)
    positions[i * 3 + 2] = rand(-45, 45)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.75 }))
  return points
}

// ---------- 场景 ----------

export function createGameScene([canvas, callbacks]) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  const dayColor = new THREE.Color(0x9ec4e8)
  const nightColor = new THREE.Color(0x0b1830)
  scene.background = dayColor.clone()
  scene.fog = new THREE.Fog(dayColor.clone(), 30, 85)

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 250)
  camera.position.set(10, 14, 16)

  const hemi = new THREE.HemisphereLight(0xdcecff, 0x40536b, 1.5)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.2)
  sun.position.set(18, 30, 14)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = -35
  sun.shadow.camera.right = 35
  sun.shadow.camera.top = 35
  sun.shadow.camera.bottom = -35
  scene.add(sun)

  const ground = mesh(new THREE.PlaneGeometry(120, 120), makeMaterial(0xdfeaf2))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const pathMat = makeMaterial(0xc9d8e3)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    const p = mesh(new THREE.CircleGeometry(rand(0.5, 1.6), 12), pathMat)
    p.rotation.x = -Math.PI / 2
    p.position.set(Math.cos(a) * rand(6, 32), 0.02, Math.sin(a) * rand(6, 32))
    scene.add(p)
  }

  const cabin = createCabin()
  cabin.group.scale.setScalar(0.001)
  scene.add(cabin.group)

  const campfire = createCampfire()
  campfire.group.position.set(4.5, 0, 3.5)
  scene.add(campfire.group)

  const player = createPlayer()
  player.position.set(0, 20, 7)
  scene.add(player)

  const snow = createSnow()
  scene.add(snow)

  const interactables = []
  const addResource = (id, kind, label, object, x, z) => {
    object.position.set(x, 0, z)
    scene.add(object)
    interactables.push({ id, kind, label, object, active: true, respawn: 0 })
  }
  const treePositions = [[-12, -8], [-18, 6], [10, -14], [16, 8], [-6, 18], [22, -4], [-24, -16], [6, 24]]
  treePositions.forEach(([x, z], i) => addResource(`tree-${i}`, 'tree', '枯木', createTree(x, z), x, z))
  const rockPositions = [[-9, 10], [13, 12], [-20, -4], [20, 16], [-3, -20]]
  rockPositions.forEach(([x, z], i) => addResource(`rock-${i}`, 'rock', '冻石', createRock(x, z), x, z))
  const bushPositions = [[8, 8], [-14, 14], [18, -8], [-22, 10], [2, -12]]
  bushPositions.forEach(([x, z], i) => addResource(`bush-${i}`, 'bush', '浆果丛', createBush(x, z), x, z))
  addResource('water', 'water', '融雪池', createWater(-6, -9), -6, -9)

  const animals = []
  const animalSpawns = [['deer', 15, -22], ['rabbit', -16, 22], ['deer', 26, 10], ['rabbit', -28, -8]]
  animalSpawns.forEach(([kind, x, z], i) => {
    const object = createAnimal(x, z, kind)
    scene.add(object)
    animals.push({
      id: `animal-${i}`,
      kind,
      label: kind === 'deer' ? '雪鹿' : '雪兔',
      object,
      active: true,
      respawn: 0,
      phase: rand(0, Math.PI * 2),
      home: new THREE.Vector2(x, z)
    })
  })

  const keys = new Set()
  const clock = new THREE.Clock()
  let falling = true
  let fallVelocity = 0
  let landed = false
  let cabinScale = 0.001
  let night = false
  let currentPrompt = ''
  let elapsed = 0
  let moving = false
  let gatherState = null
  let portraitMode = false
  const GATHER_SECONDS = { tree: 2.2, rock: 1.8, bush: 1.0, water: 1.0, deer: 2.6, rabbit: 2.4 }

  const onKeyDown = (e) => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault()
    }
    keys.add(e.code)
    if (e.code === 'KeyE') startGather()
    if (e.code === 'KeyC' && !e.repeat) portraitMode = !portraitMode
  }
  const onKeyUp = (e) => keys.delete(e.code)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)

  function announcePrompt(text) {
    if (text !== currentPrompt) {
      currentPrompt = text
      callbacks.onPrompt(text)
    }
  }

  function nearby() {
    let best = null
    let bestDistance = 3.2
    for (const item of interactables.concat(animals)) {
      if (!item.active) continue
      const d = player.position.distanceTo(item.object.position)
      if (d < bestDistance) {
        bestDistance = d
        best = item
      }
    }
    return best
  }

  function showTool(name) {
    const data = player.userData
    if (data.currentTool === (name || null)) return
    for (const key of Object.keys(data.tools)) data.tools[key].visible = key === name
    data.currentTool = name || null
    if (callbacks.onTool) callbacks.onTool(name || '')
  }

  function toolFor(kind) {
    if (kind === 'tree') return 'axe'
    if (kind === 'rock') return 'pickaxe'
    if (kind === 'deer' || kind === 'rabbit') return 'spear'
    return ''
  }

  function startGather() {
    if (falling || gatherState) return
    const target = nearby()
    if (!target) {
      announcePrompt('附近没有可交互目标')
      return
    }
    const verb = target.kind === 'deer' || target.kind === 'rabbit' ? '狩猎' : '采集'
    const tool = toolFor(target.kind)
    showTool(tool)
    // 采集开始即锁定移动，清掉可能残留的方向键
    keys.clear()
    gatherState = {
      target, verb, tool,
      label: target.label,
      duration: GATHER_SECONDS[target.kind] || 1.6,
      progress: 0,
      startedAt: performance.now()
    }
    callbacks.onGatherStart(verb, target.label, tool)
    callbacks.onGatherProgress(0)
  }

  function completeGather() {
    const g = gatherState
    gatherState = null
    callbacks.onGatherProgress(1)
    callbacks.onAction(g.verb, g.target.id, g.label, g.tool)
    callbacks.onGatherEnd()
    g.target.active = false
    g.target.object.visible = false
    g.target.respawn = g.target.kind === 'tree' || g.target.kind === 'rock' ? 28 : 18
    announcePrompt('')
  }

  function updateGather() {
    const g = gatherState
    const data = player.userData
    const held = (performance.now() - g.startedAt) / 1000
    // 面向采集目标
    const dx = g.target.object.position.x - player.position.x
    const dz = g.target.object.position.z - player.position.z
    player.rotation.y = Math.atan2(dx, dz)
    // 循环挥动工具：举起 → 劈下，动作不省略（按真实时间驱动，低帧率也不跳帧）
    const phase = (held * 2.4) % 1
    const lift = phase < 0.55 ? phase / 0.55 : 1 - (phase - 0.55) / 0.45
    data.rightArm.rotation.x = -0.25 - lift * 1.85
    data.leftArm.rotation.x = lift * 0.3
    data.rightLeg.rotation.x = lift * 0.12
    data.leftLeg.rotation.x = -lift * 0.12
    player.position.y = lift * 0.06
    // 按真实经过时间推进进度，帧率不影响采集时长
    g.progress = Math.min(1, held / g.duration)
    callbacks.onGatherProgress(g.progress)
    announcePrompt(sprintfPrompt(g))
    if (g.progress >= 1) completeGather()
  }

  function sprintfPrompt(g) {
    return `正在${g.verb} ${g.label} · ${Math.round(g.progress * 100)}%`
  }

  function resize() {
    const width = canvas.clientWidth || 800
    const height = canvas.clientHeight || 520
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  function animate() {
    const dt = Math.min(clock.getDelta(), 0.05)
    elapsed += dt
    const data = player.userData

    if (falling) {
      fallVelocity -= 26 * dt
      player.position.y += fallVelocity * dt
      player.rotation.y += dt * 3
      data.leftArm.rotation.x = -Math.sin(elapsed * 7) * 0.7
      data.rightArm.rotation.x = Math.sin(elapsed * 7) * 0.7
      data.leftLeg.rotation.x = Math.sin(elapsed * 7) * 0.4
      data.rightLeg.rotation.x = -Math.sin(elapsed * 7) * 0.4
      if (player.position.y <= 0) {
        player.position.y = 0
        player.rotation.y = 0.55
        falling = false
        landed = true
        callbacks.onLand()
      }
    } else if (gatherState) {
      // 采集锁定：不处理方向键，只推进采集动作与进度
      moving = false
      updateGather()
    } else {
      let dx = 0
      let dz = 0
      if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1
      if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1
      moving = dx !== 0 || dz !== 0
      if (moving) {
        const len = Math.hypot(dx, dz)
        dx /= len
        dz /= len
        const speed = 7 * dt
        player.position.x = THREE.MathUtils.clamp(player.position.x + dx * speed, -48, 48)
        player.position.z = THREE.MathUtils.clamp(player.position.z + dz * speed, -48, 48)
        player.rotation.y = Math.atan2(dx, dz)
        player.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.12
        const sw = Math.sin(elapsed * 9) * 0.55
        data.leftArm.rotation.x = -sw
        data.rightArm.rotation.x = sw
        data.leftLeg.rotation.x = sw
        data.rightLeg.rotation.x = -sw
      } else {
        player.position.y = 0
        for (const part of [data.leftArm, data.rightArm, data.leftLeg, data.rightLeg]) {
          part.rotation.x += (0 - part.rotation.x) * Math.min(1, dt * 10)
        }
      }
    }

    if (landed && cabinScale < 1) {
      cabinScale = Math.min(1, cabinScale + dt * 1.6)
      const eased = 1 - Math.pow(1 - cabinScale, 3)
      cabin.group.scale.setScalar(eased)
      cabin.group.position.y = (1 - eased) * 6
    }

    if (!gatherState) {
      const target = nearby()
      announcePrompt(target ? `按 E ${target.kind === 'deer' || target.kind === 'rabbit' ? '狩猎' : '采集'} ${target.label}` : '')
    }

    for (const item of interactables.concat(animals)) {
      if (!item.active) {
        item.respawn -= dt
        if (item.respawn <= 0) {
          item.active = true
          item.object.visible = true
        }
      }
    }
    for (const a of animals) {
      if (!a.active) continue
      a.phase += dt * 0.7
      a.object.position.x = THREE.MathUtils.clamp(a.home.x + Math.sin(a.phase) * 4, -45, 45)
      a.object.position.z = THREE.MathUtils.clamp(a.home.y + Math.cos(a.phase * 0.8) * 3, -45, 45)
      a.object.rotation.y = -a.phase
    }

    campfire.flame.scale.y = 1 + Math.sin(elapsed * 8) * 0.16
    campfire.glow.intensity = 10 + Math.sin(elapsed * 7) * 3

    const positions = snow.geometry.attributes.position
    for (let i = 0; i < positions.count; i++) {
      let y = positions.getY(i) - dt * (1.4 + (i % 5) * 0.25)
      if (y < 0) y = 30
      positions.setY(i, y)
    }
    positions.needsUpdate = true

    let desired
    if (portraitMode) {
      // 人物特写：相机绕到角色正面、拉近，看清面孔、头发、衣服与鞋子
      const a = player.rotation.y
      desired = new THREE.Vector3(
        player.position.x + Math.sin(a) * 2.3 + Math.cos(a) * 0.35,
        player.position.y + 1.75,
        player.position.z + Math.cos(a) * 2.3 - Math.sin(a) * 0.35
      )
      camera.lookAt(player.position.x, player.position.y + 1.5, player.position.z)
      camera.position.lerp(desired, Math.min(1, dt * 2.4))
    } else {
      desired = new THREE.Vector3(player.position.x + 5, player.position.y + 5.5, player.position.z + 7)
      camera.position.lerp(desired, Math.min(1, dt * 3.2))
      camera.lookAt(player.position.x, player.position.y + 1.35, player.position.z)
    }

    renderer.render(scene, camera)
    requestAnimationFrame(animate)
  }
  animate()

  const api = {
    sync(options) {
      const data = options || {}
      const level = Math.max(1, Math.min(3, data.houseLevel || 1))
      cabin.walls.visible = level >= 2
      cabin.tower.visible = level >= 3
      cabin.windowMat.emissiveIntensity = night ? 2.2 : 0.4
      campfire.group.visible = !!data.fire
      const wantNight = !!data.night
      if (wantNight !== night) {
        night = wantNight
        scene.background.copy(night ? nightColor : dayColor)
        scene.fog.color.copy(night ? nightColor : dayColor)
        hemi.intensity = night ? 0.45 : 1.5
        sun.intensity = night ? 0.35 : 2.2
      }
    },
    reset() {
      player.position.set(0, 20, 7)
      player.rotation.set(0, 0, 0)
      for (const part of [player.userData.leftArm, player.userData.rightArm, player.userData.leftLeg, player.userData.rightLeg]) {
        part.rotation.x = 0
      }
      showTool('')
      gatherState = null
      callbacks.onGatherProgress(0)
      callbacks.onGatherEnd()
      keys.clear()
      falling = true
      landed = false
      fallVelocity = 0
      cabinScale = 0.001
      cabin.group.scale.setScalar(0.001)
      for (const item of interactables.concat(animals)) {
        item.active = true
        item.object.visible = true
        item.respawn = 0
      }
    },
    debug() {
      return {
        x: player.position.x,
        y: player.position.y,
        z: player.position.z,
        falling,
        landed,
        tool: player.userData.currentTool || '',
        portrait: portraitMode,
        rightArmX: player.userData.rightArm.rotation.x,
        gathering: gatherState ? { progress: gatherState.progress, verb: gatherState.verb, label: gatherState.label } : null
      }
    },
    teleport(x, z) {
      player.position.x = x
      player.position.z = z
      player.position.y = 0
      falling = false
      if (!landed) {
        landed = true
        callbacks.onLand()
      }
    }
  }

  window.__woodenScene = api
  return api
}
