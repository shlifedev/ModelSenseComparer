// Minimal WebGL2 utilities: shader composition, float texture/FBO creation,
// mesh/BVH GPU upload, and Kulla-Conty LUT baking.

export function createGLContext(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    throw new Error('이 브라우저는 WebGL2를 지원하지 않습니다. 최신 Chrome/Safari/Firefox에서 열어 주세요.');
  }
  const extColorFloat = gl.getExtension('EXT_color_buffer_float');
  if (!extColorFloat) {
    throw new Error('WebGL2 EXT_color_buffer_float 확장이 필요합니다.');
  }
  // Optional linear filtering (not required since we fetch with NEAREST + manual bilinear)
  gl.getExtension('OES_texture_float_linear');
  return gl;
}

export function stripVersionDirective(src) {
  return src.replace(/^\s*#version\s+300\s+es[^\n]*\n?/, '');
}

export function composeShader(parts, defines = {}) {
  let out = '#version 300 es\n';
  for (const [k, v] of Object.entries(defines)) {
    out += `#define ${k} ${v}\n`;
  }
  for (const p of parts) {
    out += '\n' + stripVersionDirective(p) + '\n';
  }
  return out;
}

export function compileShader(gl, type, source, label = 'shader') {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'unknown error';
    const numbered = source
      .split('\n')
      .map((line, idx) => `${String(idx + 1).padStart(4, ' ')}: ${line}`)
      .join('\n');
    console.error(`[Shader Compile Error: ${label}]\n${log}\n${numbered.slice(0, 6000)}`);
    gl.deleteShader(sh);
    throw new Error(`Shader compile error (${label}): ${log.slice(0, 400)}`);
  }
  return sh;
}

export function createProgram(gl, vertSrc, fragSrc, label = 'program') {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc, `${label}:vert`);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc, `${label}:frag`);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'unknown link error';
    gl.deleteProgram(prog);
    throw new Error(`Program link error (${label}): ${log}`);
  }
  return prog;
}

export const FULLSCREEN_VERT_SRC = `#version 300 es
precision highp float;
const vec2 VERTS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
void main() {
  gl_Position = vec4(VERTS[gl_VertexID], 0.0, 1.0);
}
`;

export function createFloatTexture(gl, width, height, data = null) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  return tex;
}

export function createFBO(gl, colorAttachments) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const drawBuffers = [];
  for (let i = 0; i < colorAttachments.length; i++) {
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0 + i,
      gl.TEXTURE_2D,
      colorAttachments[i],
      0
    );
    drawBuffers.push(gl.COLOR_ATTACHMENT0 + i);
  }
  gl.drawBuffers(drawBuffers);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return fbo;
}

// Pack 3-component float array into RGBA32F texture with fixed width
export function packVec3Texture(gl, arr, count, texW = 2048) {
  const texH = Math.max(1, Math.ceil(count / texW));
  const padded = new Float32Array(texW * texH * 4);
  for (let i = 0; i < count; i++) {
    const s = i * 3;
    const d = i * 4;
    padded[d] = arr[s];
    padded[d + 1] = arr[s + 1];
    padded[d + 2] = arr[s + 2];
    padded[d + 3] = 0;
  }
  return { tex: createFloatTexture(gl, texW, texH, padded), width: texW, height: texH };
}

export function packTriTexture(gl, indices, matIds, triCount, texW = 2048) {
  const texH = Math.max(1, Math.ceil(triCount / texW));
  const padded = new Float32Array(texW * texH * 4);
  for (let i = 0; i < triCount; i++) {
    const s = i * 3;
    const d = i * 4;
    padded[d] = indices[s];
    padded[d + 1] = indices[s + 1];
    padded[d + 2] = indices[s + 2];
    padded[d + 3] = matIds ? matIds[i] : 0;
  }
  return { tex: createFloatTexture(gl, texW, texH, padded), width: texW, height: texH };
}

export function packVec4Texture(gl, arr, count, texW = 2048) {
  const texH = Math.max(1, Math.ceil(count / texW));
  const padded = new Float32Array(texW * texH * 4);
  padded.set(arr.subarray(0, count * 4));
  return { tex: createFloatTexture(gl, texW, texH, padded), width: texW, height: texH };
}

export function uploadMeshToGPU(gl, mesh, texW = 2048) {
  const pos = packVec3Texture(gl, mesh.positions, mesh.vertCount, texW);
  const norm = packVec3Texture(gl, mesh.normals, mesh.vertCount, texW);
  const tri = packTriTexture(gl, mesh.indices, mesh.matIds, mesh.triCount, texW);
  const bvhA = packVec4Texture(gl, mesh.bvh.nodeTexA, mesh.bvh.nodeCount, texW);
  const bvhB = packVec4Texture(gl, mesh.bvh.nodeTexB, mesh.bvh.nodeCount, texW);
  return {
    posTex: pos.tex,
    normTex: norm.tex,
    triTex: tri.tex,
    bvhATex: bvhA.tex,
    bvhBTex: bvhB.tex,
    texW,
    nodeCount: mesh.bvh.nodeCount,
    triCount: mesh.triCount,
    vertCount: mesh.vertCount,
    bounds: mesh.bounds,
    center: mesh.center,
    dispose() {
      gl.deleteTexture(pos.tex);
      gl.deleteTexture(norm.tex);
      gl.deleteTexture(tri.tex);
      gl.deleteTexture(bvhA.tex);
      gl.deleteTexture(bvhB.tex);
    },
  };
}

// Create 1x1 dummy float texture for scenes without BVH mesh
export function createDummyTextures(gl) {
  return {
    tex: createFloatTexture(gl, 1, 1, new Float32Array([0, 0, 0, 0])),
    dispose() {
      gl.deleteTexture(this.tex);
    },
  };
}

// Bake Kulla-Conty (2017) energy-conserving GGX directional albedo LUTs on GPU once at startup
export function bakeKullaContyLUTs(gl, commonGLSL, lutGLSL, emptyVao) {
  gl.bindVertexArray(emptyVao);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  // 1. Conductor E(mu, rough) [64x64]
  const lutE = createFloatTexture(gl, 64, 64, null);
  const fboE = createFBO(gl, [lutE]);
  const progE = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([commonGLSL, lutGLSL], { LUT_MODE: 0 }), 'lutE');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboE);
  gl.viewport(0, 0, 64, 64);
  gl.useProgram(progE);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // 2. Conductor E_avg(rough) [1x64]
  const lutEAvg = createFloatTexture(gl, 1, 64, null);
  const fboEAvg = createFBO(gl, [lutEAvg]);
  const progEAvg = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([commonGLSL, lutGLSL], { LUT_MODE: 1 }), 'lutEAvg');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboEAvg);
  gl.viewport(0, 0, 1, 64);
  gl.useProgram(progEAvg);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, lutE);
  gl.uniform1i(gl.getUniformLocation(progEAvg, 'uLutE'), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // 3. Dielectric E_enter / E_exit atlas [1024x32] (32 slices of n in [1.0, 2.6])
  const lutDiel = createFloatTexture(gl, 1024, 32, null);
  const fboDiel = createFBO(gl, [lutDiel]);
  const progDiel = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([commonGLSL, lutGLSL], { LUT_MODE: 2 }), 'lutDiel');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboDiel);
  gl.viewport(0, 0, 1024, 32);
  gl.useProgram(progDiel);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // 4. Dielectric E_avg_enter / E_avg_exit [32x32]
  const lutDielAvg = createFloatTexture(gl, 32, 32, null);
  const fboDielAvg = createFBO(gl, [lutDielAvg]);
  const progDielAvg = createProgram(gl, FULLSCREEN_VERT_SRC, composeShader([commonGLSL, lutGLSL], { LUT_MODE: 3 }), 'lutDielAvg');
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboDielAvg);
  gl.viewport(0, 0, 32, 32);
  gl.useProgram(progDielAvg);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, lutDiel);
  gl.uniform1i(gl.getUniformLocation(progDielAvg, 'uLutDiel'), 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fboE);
  gl.deleteFramebuffer(fboEAvg);
  gl.deleteFramebuffer(fboDiel);
  gl.deleteFramebuffer(fboDielAvg);
  gl.deleteProgram(progE);
  gl.deleteProgram(progEAvg);
  gl.deleteProgram(progDiel);
  gl.deleteProgram(progDielAvg);

  return {
    lutE,
    lutEAvg,
    lutDiel,
    lutDielAvg,
    dispose() {
      gl.deleteTexture(lutE);
      gl.deleteTexture(lutEAvg);
      gl.deleteTexture(lutDiel);
      gl.deleteTexture(lutDielAvg);
    },
  };
}
