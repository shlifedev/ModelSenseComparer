// Raw WebGL2 helpers: shaders, FBOs, textures, and async GPU timer queries

export function initWebGL2(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) {
    throw new Error('WebGL2 is not supported in this browser.');
  }

  const extColorFloat = gl.getExtension('EXT_color_buffer_float');
  if (!extColorFloat) {
    throw new Error('EXT_color_buffer_float is required for HDR / linear depth buffers.');
  }
  const extFloatLinear = gl.getExtension('OES_texture_float_linear');
  const extHalfFloatLinear = gl.getExtension('OES_texture_half_float_linear');
  const extTimer = gl.getExtension('EXT_disjoint_timer_query_webgl2');

  const debugRendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuRenderer = debugRendererInfo
    ? gl.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL)
    : gl.getParameter(gl.RENDERER);

  return {
    gl,
    caps: {
      floatLinear: !!extFloatLinear,
      halfFloatLinear: !!extHalfFloatLinear,
      timerQuery: extTimer,
      gpuRenderer,
    },
  };
}

export function compileShader(gl, type, source, label = '') {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'Unknown compile error';
    // Annotate error with line context for rapid debugging
    const lines = source.split('\n');
    const m = log.match(/ERROR:\s*\d+:(\d+):/);
    let snippet = '';
    if (m) {
      const ln = parseInt(m[1], 10);
      const start = Math.max(0, ln - 5);
      const end = Math.min(lines.length, ln + 4);
      snippet = '\n' + lines.slice(start, end).map((l, i) => `${start + i + 1}: ${l}`).join('\n');
    }
    gl.deleteShader(sh);
    throw new Error(`Shader compile failed [${label}]: ${log}${snippet}`);
  }
  return sh;
}

export function createProgram(gl, vsSource, fsSource, label = '') {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource, `${label} VS`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource, `${label} FS`);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown link error';
    gl.deleteProgram(prog);
    throw new Error(`Program link failed [${label}]: ${log}`);
  }

  // Cache all active uniform locations upfront
  const uniforms = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (!info) continue;
    const name = info.name.replace(/\[0\]$/, '');
    uniforms[name] = gl.getUniformLocation(prog, name);
  }
  return { program: prog, uniforms };
}

export function createTexture2D(gl, width, height, internalFormat, format, type, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export function createTexture3D(gl, size, internalFormat, format, type, filter = gl.LINEAR, wrap = gl.REPEAT) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texImage3D(gl.TEXTURE_3D, 0, internalFormat, size, size, size, 0, format, type, null);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, wrap);
  gl.bindTexture(gl.TEXTURE_3D, null);
  return tex;
}

export function createCubeMap(gl, size, internalFormat, format, type, filter = gl.LINEAR) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
  for (let i = 0; i < 6; i++) {
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, internalFormat, size, size, 0, format, type, null);
  }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  return tex;
}

// Non-blocking ring buffer of GPU timer queries using EXT_disjoint_timer_query_webgl2
export class GpuTimer {
  constructor(gl, ext) {
    this.gl = gl;
    this.ext = ext;
    this.available = !!ext;
    this.pending = [];
    this.activeQuery = null;
    this.lastGpuMs = null;
    this.smoothGpuMs = null;
  }

  begin() {
    if (!this.available) return;
    this.poll();
    if (this.pending.length >= 6) return; // Avoid unbounded queue if GPU stalls
    const q = this.gl.createQuery();
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.activeQuery = q;
  }

  end() {
    if (!this.available || !this.activeQuery) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.activeQuery);
    this.activeQuery = null;
  }

  poll() {
    if (!this.available || this.pending.length === 0) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    if (disjoint) {
      while (this.pending.length) gl.deleteQuery(this.pending.shift());
      return;
    }
    while (this.pending.length > 0) {
      const q = this.pending[0];
      const ready = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
      if (!ready) break;
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      gl.deleteQuery(q);
      this.pending.shift();
      this.lastGpuMs = ns * 1e-6;
      this.smoothGpuMs = this.smoothGpuMs === null
        ? this.lastGpuMs
        : this.smoothGpuMs * 0.88 + this.lastGpuMs * 0.12;
    }
  }
}
