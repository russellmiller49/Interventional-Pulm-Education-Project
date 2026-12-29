import type { Anatomy } from './anatomy'
import type { ProbeFrame, Transducer } from './geometry'
import { imageLayout } from './geometry'
import { BEAMS, BLUR, DETECT, DISPLAY, FIELD, LOSS, SUM, TISSUES, TRACE, VERTEX } from './shaders'

/** What the pleural fluid looks like in this case. All 0 to 1 unless noted. */
export interface FluidLook {
  /** Floating cells and debris. */
  readonly debris: number
  /** Fibrin septa. */
  readonly septa: number
  /** Settled red cells below a level. */
  readonly layering: number
  /** How briskly debris swirls with the breath. */
  readonly swirl: number
  /** Which way is up for the patient, and the height of the settled layer along it (mm). */
  readonly up: readonly [number, number, number]
  readonly layerHeight: number
  /** How far airless lung waves about in the fluid (mm). */
  readonly float: number
  /** How far the edge of a pneumothorax moves for each millimeter of breath (mm). */
  readonly sweep: number
}

export const CLEAR_FLUID: FluidLook = {
  debris: 0,
  septa: 0,
  layering: 0,
  swirl: 0,
  up: [0, 0, 1],
  layerHeight: 0,
  float: 0,
  sweep: 0,
}

export interface ImageSettings {
  readonly depthMm: number
  /** Overall gain in dB; 0 is the machine's default. */
  readonly gain: number
  readonly near: number
  readonly far: number
}

export interface RenderInput {
  readonly frame: ProbeFrame
  readonly probe: Transducer
  readonly settings: ImageSettings
  readonly fluid: FluidLook
  readonly timeS: number
  readonly breathMm: number
  readonly beat: number
  /** 0 to 1: how readily aerated lung shows B-lines. */
  readonly wetness: number
  readonly persistence: number
  /** Motion trace: the line it reads, -1 to 1 across the image. */
  readonly trace: { readonly beam: number; readonly advance: number } | null
}

interface Target {
  readonly buffer: WebGLFramebuffer
  readonly textures: WebGLTexture[]
  readonly width: number
  readonly height: number
}

interface Beam {
  readonly focus: number
  readonly spread: number
  readonly pulse: number
  readonly grain: number
  readonly coherence: number
}

const BEAM: Record<Transducer['kind'], Beam> = {
  curvilinear: { focus: 0.62, spread: 0.0085, pulse: 0.3, grain: 0.5, coherence: 3.0 },
  linear: { focus: 0.17, spread: 0.0055, pulse: 0.095, grain: 0.16, coherence: 1.0 },
  phased: { focus: 0.8, spread: 0.012, pulse: 0.38, grain: 0.62, coherence: 4.0 },
}

const DYNAMIC_RANGE_DB = 62
const TRACE_COLUMNS = 720

export class UltrasoundUnavailable extends Error {}

export class UltrasoundRenderer {
  private readonly gl: WebGL2RenderingContext
  private readonly programs = new Map<string, WebGLProgram>()
  private readonly locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  private readonly quad: WebGLVertexArrayObject
  private readonly targets: Record<string, Target> = {}
  private wall: WebGLTexture | null = null
  private interior: WebGLTexture | null = null
  private fields: WebGLTexture | null = null
  private readonly noise: WebGLTexture
  private manifest: Anatomy['manifest'] | null = null
  private frameCount = 0
  private grayIndex = 0
  private head = 0
  /** Part of a trace column still owed from earlier frames. */
  private carry = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly beams = 288,
    private readonly samples = 832,
  ) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new UltrasoundUnavailable('WebGL 2 is not available')
    if (
      !gl.getExtension('EXT_color_buffer_float') &&
      !gl.getExtension('EXT_color_buffer_half_float')
    ) {
      throw new UltrasoundUnavailable('This browser cannot draw to floating-point images')
    }
    this.gl = gl
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)

    this.quad = gl.createVertexArray()!
    gl.bindVertexArray(this.quad)
    const corners = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    for (const [name, source] of Object.entries({
      beams: BEAMS,
      tissues: TISSUES,
      loss: LOSS,
      sum: SUM,
      field: FIELD,
      blur: BLUR,
      detect: DETECT,
      display: DISPLAY,
      trace: TRACE,
    })) {
      this.programs.set(name, this.compile(name, source))
    }

    this.noise = this.makeNoise()
    this.targets.beams = this.target(beams, 1, 2, false)
    this.targets.tissue = this.target(beams, samples, 2, false)
    this.targets.sumA = this.target(beams, samples, 1, false)
    this.targets.sumB = this.target(beams, samples, 1, false)
    this.targets.fieldA = this.target(beams, samples, 1, true)
    this.targets.fieldB = this.target(beams, samples, 1, true)
    this.targets.gray0 = this.target(beams, samples, 1, true)
    this.targets.gray1 = this.target(beams, samples, 1, true)
    this.targets.trace = this.target(TRACE_COLUMNS, samples, 1, true, true)
  }

  setAnatomy(anatomy: Anatomy): void {
    this.manifest = anatomy.manifest
    this.wall = this.volume(anatomy.wall, anatomy.manifest.size, 1)
    this.fields = this.volume(anatomy.fields, anatomy.manifest.fieldSize, 2)
  }

  setInterior(data: Uint8Array): void {
    if (!this.manifest) throw new Error('Load the anatomy first')
    if (this.interior) this.gl.deleteTexture(this.interior)
    this.interior = this.volume(data, this.manifest.size, 1)
  }

  get ready(): boolean {
    return Boolean(this.wall && this.fields && this.interior)
  }

  clearTrace(): void {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets.trace.buffer)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.head = 0
  }

  render(input: RenderInput): void {
    const { gl, targets, manifest } = this
    if (!manifest || !this.ready) return
    this.frameCount += 1
    const { probe, settings } = input
    const depth = settings.depthMm
    const step = depth / this.samples
    const beam = BEAM[probe.kind]
    const flat = probe.kind === 'linear'
    const shape = [probe.faceRadius, flat ? probe.halfWidth : probe.halfAngle, flat ? 1 : 0, depth]

    const anatomy = (name: string) => {
      const u = this.use(name)
      u.texture3D('uWall', this.wall!, 0)
      u.texture3D('uInterior', this.interior!, 1)
      u.texture3D('uFields', this.fields!, 2)
      u.texture3D('uNoise', this.noise, 3)
      u.vec3('uOrigin', manifest.originLpsMm)
      u.vec3('uSpacing', manifest.spacingMm)
      u.ivec3('uSize', manifest.size)
      u.vec3('uFace', input.frame.face)
      u.vec3('uLateral', input.frame.lateral)
      u.vec3('uDepthAxis', input.frame.depth)
      u.vec4('uShape', shape)
      u.float('uTime', input.timeS)
      u.float('uBreath', input.breathMm)
      u.float('uBeat', input.beat)
      u.float('uFrequency', probe.frequencyMHz)
      const f = input.fluid
      u.vec4('uFluid', [f.debris, f.septa, f.layering, f.swirl])
      u.vec4('uFluidLine', [...f.up, f.layerHeight])
      u.float('uFloat', f.float)
      u.float('uSweep', f.sweep)
      u.float('uNoiseCell', beam.grain)
      return u
    }

    anatomy('beams')
    this.draw(targets.beams)

    let u = anatomy('tissues')
    u.texture('uContact', targets.beams.textures[0], 4)
    u.texture('uSurface', targets.beams.textures[1], 5)
    this.draw(targets.tissue)

    u = this.use('loss')
    u.texture('uTissue', targets.tissue.textures[0], 0)
    u.float('uStep', step)
    u.float('uFrequency', probe.frequencyMHz)
    this.draw(targets.sumA)
    let from = targets.sumA
    let to = targets.sumB
    for (let offset = 1; offset < this.samples; offset *= 2) {
      u = this.use('sum')
      u.texture('uTexture', from.textures[0], 0)
      u.int('uOffset', offset)
      this.draw(to)
      ;[from, to] = [to, from]
    }

    u = this.use('field')
    u.texture('uTissue', targets.tissue.textures[0], 0)
    u.texture('uGrain', targets.tissue.textures[1], 1)
    u.texture('uLoss', from.textures[0], 2)
    u.float('uStep', step)
    u.float('uCoherence', beam.coherence)
    u.vec4('uShape', shape)
    this.draw(targets.fieldA)

    for (const axis of [0, 1]) {
      u = this.use('blur')
      u.texture('uTexture', (axis === 0 ? targets.fieldA : targets.fieldB).textures[0], 0)
      u.int('uAxis', axis)
      u.float('uStep', step)
      u.float('uPulse', beam.pulse)
      u.float('uBeams', this.beams)
      u.vec4('uShape', shape)
      u.vec4('uBeam', [beam.focus, depth * 0.45, beam.spread, flat ? 1 : 0])
      this.draw(axis === 0 ? targets.fieldB : targets.fieldA)
    }

    const before = this.grayIndex === 0 ? targets.gray0 : targets.gray1
    this.grayIndex = 1 - this.grayIndex
    const gray = this.grayIndex === 0 ? targets.gray0 : targets.gray1
    u = anatomy('detect')
    u.texture('uField', targets.fieldA.textures[0], 4)
    u.texture('uContact', targets.beams.textures[0], 5)
    u.texture('uSurface', targets.beams.textures[1], 6)
    u.texture('uTissue', targets.tissue.textures[0], 7)
    u.texture('uGrain', targets.tissue.textures[1], 8)
    u.texture('uBefore', before.textures[0], 9)
    u.float('uGain', settings.gain)
    u.float('uRange', DYNAMIC_RANGE_DB)
    u.float('uNear', settings.near)
    u.float('uFar', settings.far)
    u.float('uPersist', input.persistence)
    u.float('uFrame', this.frameCount % 997)
    u.float('uWetness', input.wetness)
    this.draw(gray)

    const { width, height } = this.canvas
    const imageHeight = input.trace ? Math.round(height * 0.62) : height
    if (input.trace) {
      this.carry += input.trace.advance * TRACE_COLUMNS
      const columns = Math.min(40, Math.floor(this.carry))
      this.carry -= Math.floor(this.carry)
      u = this.use('trace')
      u.texture('uGray', gray.textures[0], 0)
      u.float('uLine', input.trace.beam * 0.5 + 0.5)
      gl.enable(gl.SCISSOR_TEST)
      for (let i = 0; i < columns; i += 1) {
        const column = (this.head + i) % TRACE_COLUMNS
        gl.scissor(column, 0, 1, this.samples)
        this.draw(targets.trace)
      }
      gl.disable(gl.SCISSOR_TEST)
      this.head = (this.head + columns) % TRACE_COLUMNS
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const layout = imageLayout(probe, depth, width, imageHeight)
    u = this.use('display')
    u.texture('uGray', gray.textures[0], 0)
    u.vec2('uCanvas', [width, imageHeight])
    u.vec4('uShape', shape)
    u.vec3('uLayout', [layout.scale, layout.top, layout.centerX])
    u.int('uMode', 0)
    gl.viewport(0, height - imageHeight, width, imageHeight)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (input.trace) {
      const stripHeight = height - imageHeight - Math.round(height * 0.02)
      u.texture('uGray', targets.trace.textures[0], 0)
      u.int('uMode', 1)
      u.float('uHead', this.head / TRACE_COLUMNS)
      gl.viewport(0, 0, width, stripHeight)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }

  dispose(): void {
    const { gl } = this
    for (const target of Object.values(this.targets)) {
      gl.deleteFramebuffer(target.buffer)
      target.textures.forEach((texture) => gl.deleteTexture(texture))
    }
    for (const texture of [this.wall, this.interior, this.fields, this.noise]) {
      if (texture) gl.deleteTexture(texture)
    }
    this.programs.forEach((program) => gl.deleteProgram(program))
    this.wall = this.interior = this.fields = null
  }

  private draw(target: Target): void {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer)
    gl.viewport(0, 0, target.width, target.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private compile(name: string, fragment: string): WebGLProgram {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`${name}: ${gl.getShaderInfoLog(shader)}`)
      }
      gl.deleteShader(shader)
    }
    gl.bindAttribLocation(program, 0, 'aCorner')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`${name}: ${gl.getProgramInfoLog(program)}`)
    }
    this.locations.set(program, new Map())
    return program
  }

  private use(name: string) {
    const { gl } = this
    const program = this.programs.get(name)!
    const known = this.locations.get(program)!
    gl.useProgram(program)
    const at = (uniform: string) => {
      if (!known.has(uniform)) known.set(uniform, gl.getUniformLocation(program, uniform))
      return known.get(uniform)!
    }
    const bind = (kind: number) => (uniform: string, texture: WebGLTexture, unit: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(kind, texture)
      gl.uniform1i(at(uniform), unit)
    }
    return {
      texture: bind(gl.TEXTURE_2D),
      texture3D: bind(gl.TEXTURE_3D),
      float: (uniform: string, v: number) => gl.uniform1f(at(uniform), v),
      int: (uniform: string, v: number) => gl.uniform1i(at(uniform), v),
      vec2: (uniform: string, v: readonly number[]) => gl.uniform2f(at(uniform), v[0], v[1]),
      vec3: (uniform: string, v: readonly number[]) => gl.uniform3f(at(uniform), v[0], v[1], v[2]),
      vec4: (uniform: string, v: readonly number[]) =>
        gl.uniform4f(at(uniform), v[0], v[1], v[2], v[3]),
      ivec3: (uniform: string, v: readonly number[]) => gl.uniform3i(at(uniform), v[0], v[1], v[2]),
    }
  }

  private target(
    width: number,
    height: number,
    count: number,
    linear: boolean,
    wrap = false,
  ): Target {
    const { gl } = this
    const buffer = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    const textures = Array.from({ length: count }, (_, index) => {
      const texture = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height)
      const filter = linear ? gl.LINEAR : gl.NEAREST
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0 + index,
        gl.TEXTURE_2D,
        texture,
        0,
      )
      return texture
    })
    gl.drawBuffers(textures.map((_, index) => gl.COLOR_ATTACHMENT0 + index))
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new UltrasoundUnavailable('This graphics card cannot hold the image')
    }
    return { buffer, textures, width, height }
  }

  private volume(data: Uint8Array, size: readonly number[], channels: 1 | 2): WebGLTexture {
    const { gl } = this
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_3D, texture)
    const [w, h, d] = size
    if (channels === 1) {
      gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8UI, w, h, d)
      gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, w, h, d, gl.RED_INTEGER, gl.UNSIGNED_BYTE, data)
    } else {
      gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RG8, w, h, d)
      gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, w, h, d, gl.RG, gl.UNSIGNED_BYTE, data)
    }
    this.sampling(channels === 1 ? gl.NEAREST : gl.LINEAR, gl.CLAMP_TO_EDGE)
    return texture
  }

  private makeNoise(): WebGLTexture {
    const { gl } = this
    const n = 64
    const data = new Uint8Array(n * n * n * 4)
    let state = 0x9e3779b9
    for (let i = 0; i < data.length; i += 1) {
      state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d)
      state = Math.imul(state ^ (state >>> 12), 0x297a2d39)
      state = (state ^ (state >>> 15)) + 0x6d2b79f5 + i
      data[i] = (state >>> 11) & 255
    }
    const texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_3D, texture)
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, n, n, n)
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, n, n, n, gl.RGBA, gl.UNSIGNED_BYTE, data)
    this.sampling(gl.LINEAR, gl.REPEAT)
    return texture
  }

  private sampling(filter: number, wrap: number): void {
    const { gl } = this
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, wrap)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, wrap)
  }
}
