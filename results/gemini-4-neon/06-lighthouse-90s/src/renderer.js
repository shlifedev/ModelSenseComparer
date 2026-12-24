// Multi-pass WebGL2 cinematic renderer.
// 100% pure function of t: render(t) clears all FBOs and derives every uniform & transform solely from t.
const Renderer = (() => {
  function compileShader(gl, type, src, label) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      throw new Error(`Shader compile error (${label}):\n${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc, label) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, `${label}:VS`);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, `${label}:FS`);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error(`Program link error (${label}):\n${log}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    // Cache all active uniform locations
    const uniforms = {};
    const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(prog, i);
      uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, u: uniforms };
  }

  function createStandardMeshVAO(gl, mesh) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const stride = 10 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);      // aPos
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);  // aNorm
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 6 * 4);  // aUv
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 8 * 4);  // aMatId
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 9 * 4);  // aExtra

    gl.bindVertexArray(null);
    return { vao, indexCount: mesh.indexCount };
  }

  function createOceanVAO(gl, mesh) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);

    gl.bindVertexArray(null);
    return { vao, indexCount: mesh.indexCount };
  }

  function createInstancedQuadVAO(gl, quadVerts, instData, instLayouts) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const qbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, qbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);

    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ARRAY_BUFFER, instData, gl.STATIC_DRAW);

    for (const l of instLayouts) {
      gl.enableVertexAttribArray(l.loc);
      gl.vertexAttribPointer(l.loc, l.size, gl.FLOAT, false, l.stride, l.offset);
      gl.vertexAttribDivisor(l.loc, 1);
    }

    gl.bindVertexArray(null);
    return vao;
  }

  function extractNormalMat3(m4) {
    // Upper-left 3x3 inverse-transpose (for uniform scale + pure rotation, upper-left 3x3 works directly!)
    return new Float32Array([
      m4[0], m4[1], m4[2],
      m4[4], m4[5], m4[6],
      m4[8], m4[9], m4[10],
    ]);
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // Needed for pixel verification readback at any time
    });
    if (!gl) {
      throw new Error('WebGL2 is required to render this cinematic.');
    }

    const hasFloatFBO = !!gl.getExtension('EXT_color_buffer_float');
    const hdrInternalFmt = hasFloatFBO ? gl.RGBA16F : gl.RGBA8;
    const hdrType = hasFloatFBO ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    // Compile all shader programs
    const progs = {
      sky:        createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.SKY_FS, 'Sky'),
      ocean:      createProgram(gl, Shaders.OCEAN_VS,      Shaders.OCEAN_FS, 'Ocean'),
      world:      createProgram(gl, Shaders.WORLD_VS,      Shaders.WORLD_FS, 'World'),
      glass:      createProgram(gl, Shaders.WORLD_VS,      Shaders.GLASS_FS, 'Glass'),
      volumetric: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.VOLUMETRIC_FS, 'Volumetric'),
      rain:       createProgram(gl, Shaders.RAIN_VS,       Shaders.RAIN_FS, 'Rain'),
      spray:      createProgram(gl, Shaders.SPRAY_VS,      Shaders.SPRAY_FS, 'Spray'),
      spark:      createProgram(gl, Shaders.SPARK_VS,      Shaders.SPARK_FS, 'Spark'),
      extract:    createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.BLOOM_EXTRACT_FS, 'BloomExtract'),
      blur:       createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.BLUR_FS, 'Blur'),
      anamorphic: createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.ANAMORPHIC_FS, 'Anamorphic'),
      composite:  createProgram(gl, Shaders.FULLSCREEN_VS, Shaders.COMPOSITE_FS, 'Composite'),
    };

    const emptyVao = gl.createVertexArray();

    // Build all procedural 3D meshes
    const meshes = {
      ocean:       createOceanVAO(gl, Geometry.createOceanMesh()),
      headland:    createStandardMeshVAO(gl, Geometry.createHeadlandMesh()),
      lighthouse:  createStandardMeshVAO(gl, Geometry.createLighthouseStaticMesh()),
      switchLever: createStandardMeshVAO(gl, Geometry.createSwitchLeverMesh()),
      gearMain:    createStandardMeshVAO(gl, Geometry.createGearMesh(32, 0.78, 0.24, 0.11)),
      gearPinion:  createStandardMeshVAO(gl, Geometry.createGearMesh(14, 0.35, 0.12, 0.12)),
      gearFlywheel:createStandardMeshVAO(gl, Geometry.createGearMesh(18, 0.44, 0.14, 0.08)),
      fresnel:     createStandardMeshVAO(gl, Geometry.createFresnelLensMesh()),
      filament:    createStandardMeshVAO(gl, Geometry.createFilamentMesh()),
      glass:       createStandardMeshVAO(gl, Geometry.createLanternGlassMesh()),
      ship:        createStandardMeshVAO(gl, Geometry.createShipMesh()),
    };

    // Instanced particle VAOs
    const rainQuad = new Float32Array([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1]);
    const centeredQuad = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);

    const rainInst = Geometry.createRainInstances(4200);
    const rainVao = createInstancedQuadVAO(gl, rainQuad, rainInst.data, [
      { loc: 1, size: 4, stride: 16, offset: 0 },
    ]);

    const sprayInst = Geometry.createSprayInstances(520);
    const sprayVao = createInstancedQuadVAO(gl, centeredQuad, sprayInst.data, [
      { loc: 1, size: 4, stride: 32, offset: 0 },
      { loc: 2, size: 4, stride: 32, offset: 16 },
    ]);

    const sparkInst = Geometry.createSparkInstances(420);
    const sparkVao = createInstancedQuadVAO(gl, centeredQuad, sparkInst.data, [
      { loc: 1, size: 4, stride: 16, offset: 0 },
    ]);

    // Render targets (managed on resize)
    let width = 0;
    let height = 0;
    let targets = null;

    function createColorTex(w, h) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdrInternalFmt, w, h, 0, gl.RGBA, hdrType, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    function createDepthTex(w, h) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    function createFBO(colorTex, depthTex = null) {
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
      if (depthTex) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
      }
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error(`Framebuffer incomplete: 0x${status.toString(16)}`);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return fbo;
    }

    function destroyTargets() {
      if (!targets) return;
      for (const k of Object.keys(targets)) {
        const obj = targets[k];
        if (obj.fbo) gl.deleteFramebuffer(obj.fbo);
        if (obj.tex) gl.deleteTexture(obj.tex);
        if (obj.depthTex) gl.deleteTexture(obj.depthTex);
      }
      targets = null;
    }

    function resize(w, h) {
      const nw = Math.max(320, Math.round(w));
      const nh = Math.max(180, Math.round(h));
      if (nw === width && nh === height && targets) return;
      destroyTargets();
      width = nw;
      height = nh;
      canvas.width = width;
      canvas.height = height;

      const hw = Math.max(160, width >> 1);
      const hh = Math.max(90, height >> 1);
      const qw = Math.max(80, width >> 2);
      const qh = Math.max(45, height >> 2);

      const sceneTex = createColorTex(width, height);
      const sceneDepth = createDepthTex(width, height);
      const volTex = createColorTex(hw, hh);
      const bloomATex = createColorTex(qw, qh);
      const bloomBTex = createColorTex(qw, qh);
      const anamTex = createColorTex(qw, qh);

      targets = {
        scene:  { fbo: createFBO(sceneTex, sceneDepth), tex: sceneTex, depthTex: sceneDepth, w: width, h: height },
        vol:    { fbo: createFBO(volTex), tex: volTex, w: hw, h: hh },
        bloomA: { fbo: createFBO(bloomATex), tex: bloomATex, w: qw, h: qh },
        bloomB: { fbo: createFBO(bloomBTex), tex: bloomBTex, w: qw, h: qh },
        anam:   { fbo: createFBO(anamTex), tex: anamTex, w: qw, h: qh },
      };
    }

    const identityM4 = Math3D.mat4Identity();
    const identityN3 = extractNormalMat3(identityM4);

    function drawMesh(progObj, meshObj, modelM4) {
      gl.uniformMatrix4fv(progObj.u.uModel, false, modelM4);
      gl.uniformMatrix3fv(progObj.u.uNormalMat, false, extractNormalMat3(modelM4));
      gl.bindVertexArray(meshObj.vao);
      gl.drawElements(gl.TRIANGLES, meshObj.indexCount, gl.UNSIGNED_INT, 0);
    }

    function setCommonWorldUniforms(p, state, viewProj) {
      const u = p.u;
      const { t, lightning, lighthouse, ship, camera, fogDensity } = state;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform3fv(u.uCamPos, camera.eye);
      gl.uniform1f(u.uTime, t);
      gl.uniform1f(u.uLightning, lightning.intensity);
      gl.uniform3fv(u.uBoltDir, lightning.boltDir);
      gl.uniform1f(u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(u.uFilamentHeat, lighthouse.filamentHeat);
      if (u.uFogDensity) gl.uniform1f(u.uFogDensity, fogDensity);
      if (u.uStairWins) gl.uniform4fv(u.uStairWins, lighthouse.stairWindows);
      if (u.uKeeperLamp) gl.uniform1f(u.uKeeperLamp, lighthouse.keeperLamp);
      if (u.uSparkPulse) gl.uniform1f(u.uSparkPulse, lighthouse.sparkPulse);
      if (u.uShipLampPos) gl.uniform3fv(u.uShipLampPos, ship.lampPos);
      if (u.uShipSignal) gl.uniform1f(u.uShipSignal, ship.signalPower);
      if (u.uShipCabin) gl.uniform1f(u.uShipCabin, ship.cabinGlow);
    }

    // Pure stateless frame render for exact timestamp t in [0, 90]
    function render(t) {
      if (!targets) resize(canvas.width || 1920, canvas.height || 1080);

      const state = Timeline.evaluate(t);
      const { camera, lightning, lighthouse, ship, storm, rainIntensity, fogDensity } = state;

      const aspect = width / height;
      const near = camera.shot.interior ? 0.12 : 0.45;
      const far = 1200.0;
      const proj = Math3D.mat4Perspective(camera.fovY, aspect, near, far);
      const view = Math3D.mat4LookAt(camera.eye, camera.target, [0, 1, 0], camera.roll);
      const viewProj = Math3D.mat4Mul(proj, view);
      const invViewProj = Math3D.mat4Invert(viewProj);

      // Extract camera Right & Up basis vectors from View matrix (rows 0 and 1)
      const camRight = [view[0], view[4], view[8]];
      const camUp    = [view[1], view[5], view[9]];

      // ================================================================
      // PASS 1..3: MAIN HDR SCENE BUFFER (with hardware depth buffer)
      // ================================================================
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.scene.fbo);
      gl.viewport(0, 0, width, height);
      gl.depthMask(true);
      gl.clearColor(0.01, 0.02, 0.035, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);

      // --- Pass 1: Storm Sky, Clouds & Lightning Bolt ---
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(progs.sky.prog);
      gl.uniformMatrix4fv(progs.sky.u.uInvViewProj, false, invViewProj);
      gl.uniform3fv(progs.sky.u.uCamPos, camera.eye);
      gl.uniform1f(progs.sky.u.uTime, state.t);
      gl.uniform1f(progs.sky.u.uLightning, lightning.intensity);
      gl.uniform1f(progs.sky.u.uBoltIntensity, lightning.boltIntensity);
      gl.uniform3fv(progs.sky.u.uBoltDir, lightning.boltDir);
      gl.uniform1f(progs.sky.u.uBoltSeed, lightning.boltSeed);
      gl.uniform1f(progs.sky.u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(progs.sky.u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(progs.sky.u.uFilamentHeat, lighthouse.filamentHeat);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // --- Pass 2: Living Gerstner Ocean Surface ---
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(progs.ocean.prog);
      gl.uniformMatrix4fv(progs.ocean.u.uViewProj, false, viewProj);
      gl.uniform3fv(progs.ocean.u.uCamPos, camera.eye);
      gl.uniform1f(progs.ocean.u.uTime, state.t);
      gl.uniform1f(progs.ocean.u.uStormScale, storm);
      gl.uniform1f(progs.ocean.u.uLightning, lightning.intensity);
      gl.uniform3fv(progs.ocean.u.uBoltDir, lightning.boltDir);
      gl.uniform1f(progs.ocean.u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(progs.ocean.u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(progs.ocean.u.uFilamentHeat, lighthouse.filamentHeat);
      gl.uniform1f(progs.ocean.u.uFogDensity, fogDensity);
      gl.uniform3fv(progs.ocean.u.uShipPos, ship.pos);
      gl.uniform3fv(progs.ocean.u.uShipLampPos, ship.lampPos);
      gl.uniform1f(progs.ocean.u.uShipSignal, ship.signalPower);
      gl.uniform1f(progs.ocean.u.uShipCabin, ship.cabinGlow);
      gl.bindVertexArray(meshes.ocean.vao);
      gl.drawElements(gl.TRIANGLES, meshes.ocean.indexCount, gl.UNSIGNED_INT, 0);

      // --- Pass 3: Opaque 3D World Geometry ---
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(progs.world.prog);
      setCommonWorldUniforms(progs.world, state, viewProj);

      // Static Headland & Reefs
      gl.uniformMatrix4fv(progs.world.u.uModel, false, identityM4);
      gl.uniformMatrix3fv(progs.world.u.uNormalMat, false, identityN3);
      gl.bindVertexArray(meshes.headland.vao);
      gl.drawElements(gl.TRIANGLES, meshes.headland.indexCount, gl.UNSIGNED_INT, 0);

      // Static Lighthouse, Watchroom & Keeper Cottage
      gl.bindVertexArray(meshes.lighthouse.vao);
      gl.drawElements(gl.TRIANGLES, meshes.lighthouse.indexCount, gl.UNSIGNED_INT, 0);

      // Animated Master Brass Knife-Switch Lever (Shot 05!)
      // Pivot at lower terminal on front of slate board (0.85, 34.84, 0.52) with panel rotY = -0.68
      const swRotY = -0.68;
      const cS = Math.cos(swRotY), sS = Math.sin(swRotY);
      const pivX = 0.85 + 0.072 * sS;
      const pivY = 34.84;
      const pivZ = 0.52 + 0.072 * cS;
      // Open lever leans out toward camera (+1.05 rad), slammed closed snaps upright (+0.02 rad) at t=42.0s!
      const leverPitch = Math3D.lerp(1.08, 0.02, lighthouse.switchProgress);
      const mSwitch = Math3D.mat4TRS(pivX, pivY, pivZ, leverPitch, swRotY, 0);
      drawMesh(progs.world, meshes.switchLever, mSwitch);

      // Interlocking Brass Clockwork Gears (Shot 05 — framed cleanly lower-left beside master switch!)
      const mGearMain = Math3D.mat4TRS(-0.18, 34.72, 0.10, 0, lighthouse.gearAngle * 0.4375, 0);
      drawMesh(progs.world, meshes.gearMain, mGearMain);

      const mGearPinion = Math3D.mat4TRS(-0.08, 34.72, 1.04, 0, -lighthouse.gearAngle + 0.22, 0);
      drawMesh(progs.world, meshes.gearPinion, mGearPinion);

      const mGearFly = Math3D.mat4TRS(-0.56, 34.96, 0.62, Math.PI * 0.5, 0.35, lighthouse.gearAngle * 1.25);
      drawMesh(progs.world, meshes.gearFlywheel, mGearFly);

      // Revolving Fresnel Catadioptric Lens Assembly (centered at (0, 37.5, 0), aligned to beamAzimuth!)
      const mFresnel = Math3D.mat4TRS(0.0, 37.5, 0.0, 0, lighthouse.beamAzimuth, 0);
      drawMesh(progs.world, meshes.fresnel, mFresnel);

      // Central Incandescent Arc/Filament Core
      const mFilament = Math3D.mat4TRS(0.0, 37.5, 0.0, 0, 0, 0);
      drawMesh(progs.world, meshes.filament, mFilament);

      // Pitching, Rolling Distant Ship (wave-coupled buoyancy!)
      const mShip = Math3D.mat4TRS(
        ship.pos[0], ship.pos[1], ship.pos[2],
        ship.pitch, ship.yaw, ship.roll
      );
      drawMesh(progs.world, meshes.ship, mShip);

      // --- Pass 3b: Translucent Rain-Streaked Lantern Storm Glass ---
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(progs.glass.prog);
      setCommonWorldUniforms(progs.glass, state, viewProj);
      gl.uniformMatrix4fv(progs.glass.u.uModel, false, identityM4);
      gl.uniformMatrix3fv(progs.glass.u.uNormalMat, false, identityN3);
      gl.bindVertexArray(meshes.glass.vao);
      gl.drawElements(gl.TRIANGLES, meshes.glass.indexCount, gl.UNSIGNED_INT, 0);

      // --- Pass 5a: Surf Spray Billboards (soft premultiplied blend into HDR scene) ---
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(progs.spray.prog);
      gl.uniformMatrix4fv(progs.spray.u.uViewProj, false, viewProj);
      gl.uniform3fv(progs.spray.u.uCamPos, camera.eye);
      gl.uniform3fv(progs.spray.u.uCamRight, camRight);
      gl.uniform3fv(progs.spray.u.uCamUp, camUp);
      gl.uniform1f(progs.spray.u.uTime, state.t);
      gl.uniform1f(progs.spray.u.uStormScale, storm);
      gl.uniform1f(progs.spray.u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(progs.spray.u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(progs.spray.u.uFilamentHeat, lighthouse.filamentHeat);
      gl.uniform1f(progs.spray.u.uLightning, lightning.intensity);
      gl.bindVertexArray(sprayVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sprayInst.count);

      // --- Pass 5b: 3D Beam-Lit Rain Streaks ---
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(progs.rain.prog);
      gl.uniformMatrix4fv(progs.rain.u.uViewProj, false, viewProj);
      gl.uniform3fv(progs.rain.u.uCamPos, camera.eye);
      gl.uniform3fv(progs.rain.u.uCamRight, camRight);
      gl.uniform1f(progs.rain.u.uTime, state.t);
      gl.uniform1f(progs.rain.u.uRainIntensity, rainIntensity);
      gl.uniform1f(progs.rain.u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(progs.rain.u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(progs.rain.u.uFilamentHeat, lighthouse.filamentHeat);
      gl.uniform1f(progs.rain.u.uLightning, lightning.intensity);
      gl.uniform3fv(progs.rain.u.uShipLampPos, ship.lampPos);
      gl.uniform1f(progs.rain.u.uShipSignal, ship.signalPower);
      gl.bindVertexArray(rainVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rainInst.count);

      // --- Pass 5c: Watchroom Electric Sparks & Illuminated Dust Motes ---
      if (camera.shot.interior) {
        gl.useProgram(progs.spark.prog);
        gl.uniformMatrix4fv(progs.spark.u.uViewProj, false, viewProj);
        gl.uniform3fv(progs.spark.u.uCamPos, camera.eye);
        gl.uniform3fv(progs.spark.u.uCamRight, camRight);
        gl.uniform3fv(progs.spark.u.uCamUp, camUp);
        gl.uniform1f(progs.spark.u.uTime, state.t);
        gl.uniform1f(progs.spark.u.uKeeperLamp, lighthouse.keeperLamp);
        gl.uniform1f(progs.spark.u.uFilamentHeat, lighthouse.filamentHeat);
        gl.uniform1f(progs.spark.u.uBeamPower, lighthouse.beamPower);
        gl.bindVertexArray(sparkVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sparkInst.count);
      }

      // ================================================================
      // PASS 4: HALF-RES VOLUMETRIC BEAM & STORM MIST RAYMARCHING
      // ================================================================
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.vol.fbo);
      gl.viewport(0, 0, targets.vol.w, targets.vol.h);
      gl.useProgram(progs.volumetric.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets.scene.depthTex);
      gl.uniform1i(progs.volumetric.u.uDepthTex, 0);
      gl.uniformMatrix4fv(progs.volumetric.u.uInvViewProj, false, invViewProj);
      gl.uniform3fv(progs.volumetric.u.uCamPos, camera.eye);
      gl.uniform1f(progs.volumetric.u.uTime, state.t);
      gl.uniform1f(progs.volumetric.u.uBeamPower, lighthouse.beamPower);
      gl.uniform3fv(progs.volumetric.u.uBeamDir, lighthouse.beamDir);
      gl.uniform1f(progs.volumetric.u.uFilamentHeat, lighthouse.filamentHeat);
      gl.uniform1f(progs.volumetric.u.uFogDensity, fogDensity);
      gl.uniform1f(progs.volumetric.u.uKeeperLamp, lighthouse.keeperLamp);
      gl.uniform1f(progs.volumetric.u.uSparkPulse, lighthouse.sparkPulse);
      gl.uniform3fv(progs.volumetric.u.uShipLampPos, ship.lampPos);
      gl.uniform1f(progs.volumetric.u.uShipSignal, ship.signalPower);
      gl.uniform1f(progs.volumetric.u.uRainIntensity, rainIntensity);
      gl.bindVertexArray(emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // ================================================================
      // PASS 6: BLOOM EXTRACT -> SEPARABLE BLUR -> ANAMORPHIC -> ACES COMPOSITE
      // ================================================================
      // 6a. Extract bright HDR peaks into quarter-res bloomA
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomA.fbo);
      gl.viewport(0, 0, targets.bloomA.w, targets.bloomA.h);
      gl.useProgram(progs.extract.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.scene.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, targets.vol.tex);
      gl.uniform1i(progs.extract.u.uSceneTex, 0);
      gl.uniform1i(progs.extract.u.uVolTex, 1);
      gl.uniform1f(progs.extract.u.uThreshold, 1.05);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 6b. Two-iteration separable wide Gaussian blur (bloomA <-> bloomB)
      gl.useProgram(progs.blur.prog);
      gl.uniform1i(progs.blur.u.uTex, 0);
      for (let pass = 0; pass < 2; pass++) {
        const spread = pass === 0 ? 1.25 : 2.6;
        // Horizontal: bloomA -> bloomB
        gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomB.fbo);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.bloomA.tex);
        gl.uniform2f(progs.blur.u.uDir, spread / targets.bloomA.w, 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Vertical: bloomB -> bloomA
        gl.bindFramebuffer(gl.FRAMEBUFFER, targets.bloomA.fbo);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.bloomB.tex);
        gl.uniform2f(progs.blur.u.uDir, 0.0, spread / targets.bloomA.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // 6c. Smooth anamorphic horizontal streak from blurred bloomA -> anam (zero boxy stepping!)
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets.anam.fbo);
      gl.viewport(0, 0, targets.anam.w, targets.anam.h);
      gl.useProgram(progs.anamorphic.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.bloomA.tex);
      gl.uniform1i(progs.anamorphic.u.uTex, 0);
      gl.uniform1f(progs.anamorphic.u.uTexelX, 1.0 / targets.bloomA.w);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 6d. Final Filmic ACES Composite to Default Framebuffer
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(progs.composite.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.scene.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, targets.vol.tex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, targets.bloomA.tex);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, targets.anam.tex);
      gl.uniform1i(progs.composite.u.uSceneTex, 0);
      gl.uniform1i(progs.composite.u.uVolTex, 1);
      gl.uniform1i(progs.composite.u.uBloomTex, 2);
      gl.uniform1i(progs.composite.u.uAnamTex, 3);
      gl.uniform1f(progs.composite.u.uTime, state.t);
      gl.uniform1f(progs.composite.u.uExposure, camera.exposure);
      gl.uniform1f(progs.composite.u.uFade, camera.fade);
      gl.uniform1f(progs.composite.u.uRainOnLens, camera.rainOnLens);
      gl.uniform2f(progs.composite.u.uResolution, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.depthMask(true);
      return state;
    }

    // Read RGBA pixels from canvas (used by ?verify=1 determinism & luminance checks)
    function readPixels(x, y, w, h) {
      const buf = new Uint8Array(w * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      return buf;
    }

    return {
      gl,
      resize,
      render,
      readPixels,
      getSize: () => ({ width, height }),
      hasFloatFBO,
    };
  }

  return { create };
})();
