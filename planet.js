/* Ivory Horizons: tiny-planet renderer (WebGL2, no dependencies).
   Wraps a panorama into a small planet and unrolls it into a full landscape as `progress` goes 0 → 1.
   Scene options: pano, horizon (0-1 from the top of the image), sky [r,g,b],
   water [top, bottom, strength], dust [strength, r, g, b], sway (balloon bobbing). */
(() => {
  const ASPECT = 2048 / 1142;
  const VERT = `#version 300 es
  in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FRAG = `#version 300 es
  precision highp float;
  out vec4 o;
  uniform vec2 uRes; uniform float uT, uTime, uMix, uRot, uR0, uTexW, uTwist, uDip, uTop; uniform vec2 uShift, uLift;
  uniform sampler2D uTex; uniform float uH, uSway; uniform vec3 uSky, uWater; uniform vec4 uDust;
  const float PI = 3.14159265, ASPECT = ${ASPECT.toFixed(5)};

  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }

  vec3 pick(sampler2D tex, vec2 uv, float H, vec3 water, vec4 dust, float sway, float lod){
    float v = uv.y;
    // keep going past the bottom edge by folding back into the ground, never into the sky
    if (v > 1.) v = 1. - .16 * (1. - abs(mod((v - 1.) / .16, 2.) - 1.));
    vec2 q = vec2(uv.x, max(v, .002));
    if (water.z > 0.) {
      float m = smoothstep(water.x, water.x + .05, v) * (1. - smoothstep(water.y - .1, water.y, v)) * water.z;
      float depth = .4 + 3. * max(v - H, 0.);
      q.x += m * depth * .0016 * sin(v * 260. - uTime * 1.7 + 3. * sin(uv.x * 62.832 + uTime * .5));
      q.y += m * depth * .0022 * sin(uv.x * 169.646 + uTime * 1.3 + v * 90.);
    }
    if (sway > 0. && v < H) q.y += sway * .007 * sin(uTime * .55 + uv.x * 25.13) * smoothstep(H, H - .12, v);
    vec3 c = textureLod(tex, q, lod).rgb;
    if (water.z > 0.) {
      float m = smoothstep(water.x, water.x + .04, v) * (1. - smoothstep(water.y - .12, water.y, v));
      float g = noise(vec2(uv.x * 420., v * 900. - uTime * 1.2)) * noise(vec2(uv.x * 260. + uTime * .8, v * 500.));
      c += m * water.z * smoothstep(.58, .85, g) * .5;
    }
    if (dust.x > 0.) {
      float band = exp(-pow((v - H - .05) / .085, 2.));
      float a = uv.x * 2. * PI - uTime * .03;  // walk around a circle so the dust has no join
      float d = fbm(vec2(cos(a), sin(a)) * 2.4 + vec2(v * 14., uTime * .05 - v * 9.));
      c = mix(c, dust.yzw, clamp(band * dust.x * smoothstep(.32, .85, d), 0., .8));
    }
    return c;
  }

  vec3 scene(sampler2D tex, vec2 p, float H, vec3 sky, vec3 water, vec4 dust, float sway, float twist, float dip){
    float t = uT;
    float cover = max(uRes.x, uRes.y * ASPECT) * 1.05;
    float R0 = uR0 * dip;
    float W = exp(mix(log(2. * PI * R0), log(cover), smoothstep(0., .9, t)));
    float s = smoothstep(.12, 1., t);
    float g = min(1. / pow(max(1. - s, .04), 2.), 600.);
    float rh = W / (2. * PI) * g;
    float Hpx = W / ASPECT;
    float yh = mix(uLift.x + R0, (.5 - H) * cover / ASPECT, smoothstep(0., .95, t));
    vec2 c = vec2(uShift.x + uLift.y * (1. - t), yh - rh + uShift.y);
    vec2 d = p - c;
    float rho = max(length(d), .5), th = atan(d.x, d.y);
    float x = th * rh, y = rh * log(rho / rh);
    vec2 uv = vec2(.5 + x / W + uRot + twist * (1. - t), H - y / Hpx);
    float lod = clamp(log2(uTexW / W * rh / rho) - .35, 0., 7.);
    vec3 col = pick(tex, uv, H, water, dust, sway, lod);
    // hide the join opposite the horizon while the planet opens
    float w = smoothstep(PI - .8, PI, abs(th)) * .5;
    if (g > 1.001 && w > .001) col = mix(col, textureLod(tex, vec2(uv.x - sign(th) * g, clamp(uv.y, .002, 1.)), lod).rgb, w);
    float q = rho / rh, flatT = smoothstep(.1, .7, t);
    float fade = max((1. - flatT) * smoothstep(1.55, 2.75, q), smoothstep(.05, .0, uv.y));
    vec3 bg = mix(sky, vec3(1.), .12 * (1. - flatT) * (1. - smoothstep(2., 4.5, q)));
    // round the ground off a little so the planet reads as a solid ball
    float ball = (1. - flatT) * smoothstep(1.02, .0, q);
    col *= 1. - .14 * (1. - flatT) * smoothstep(.7, .95, q) * smoothstep(1.16, .95, q);
    col += ball * .035 + (1. - flatT) * .10 * max(0., dot(normalize(d), normalize(vec2(-.6, .8)))) * smoothstep(1., .5, q);
    return mix(col, bg, fade);
  }

  void main(){
    vec2 p = gl_FragCoord.xy - uRes * .5;
    // one place per pass; while changing place the next one is drawn on top, opening from the centre
    vec3 col = scene(uTex, p, uH, uSky, uWater, uDust, uSway, uTwist, uDip);
    float e = uMix * uMix * (3. - 2. * uMix);
    float w = uTop > .5 ? smoothstep(0., 1., e * 1.7 - .7 * length(p) / length(uRes * .5)) : 1.;
    col += (hash(gl_FragCoord.xy * .013) - .5) / 255.;
    o = vec4(col, w);
  }`;

  class IvoryPlanet {
    constructor(canvas, scenes, opts = {}) {
      this.canvas = canvas; this.scenes = scenes; this.opts = opts;
      this.progress = 0; this.index = opts.start || 0; this.next = -1; this.mix = 0;
      this.rot = 0; this.spin = 0; this.shift = [0, 0]; this.aim = [0, 0]; this.running = false;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.tex = []; this.loading = [];
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
      if (!gl) throw new Error('WebGL2 unavailable');
      this.gl = gl;
      const prog = gl.createProgram();
      const shaders = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].map(([type, src]) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); return s;
      });
      gl.linkProgram(prog);
      // compiling can take a couple of seconds on some laptops: let the driver do it in the background
      const par = gl.getExtension('KHR_parallel_shader_compile');
      this.compiled = new Promise((res, rej) => {
        const check = () => {
          if (par && !gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) return setTimeout(check, 60);
          if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return rej(new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join(' ') || 'Shader failed'));
          this.setup(prog); res();
        };
        setTimeout(check, 0);
      });
      this.compiled.catch((err) => console.info('Planet hero fell back to stills:', err.message));
      this.small = innerWidth < 760;
      // sharpest landscape for phones and dense screens, the light one when the visitor is saving data
      this.file = navigator.connection && navigator.connection.saveData ? '-1024.webp' : devicePixelRatio > 1.4 ? '-2560.webp' : '.webp';
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stop(); canvas.classList.remove('is-live'); });
      new ResizeObserver(() => { this.resize(); if (!this.running) this.draw(); }).observe(canvas);
      this.resize();
    }
    setup(prog) {
      const { gl } = this;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      this.u = {};
      for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(prog, i).name; this.u[n] = gl.getUniformLocation(prog, n);
      }
      gl.uniform1i(this.u.uTex, 0); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      this.ready = true;
    }
    resize() {
      const dpr = Math.min(devicePixelRatio || 1, this.small ? 2 : 1.5) * (this.quality || 1);
      const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
      if (w && h && (w !== this.canvas.width || h !== this.canvas.height)) { this.canvas.width = w; this.canvas.height = h; }
      this.dpr = dpr;
    }
    load(i) {
      if (this.loading[i]) return this.loading[i];
      const { gl } = this;
      const image = new Promise((res, rej) => {
        const img = new Image(); img.decoding = 'async';
        img.onload = () => {
          const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          this.texW = img.naturalWidth; this.tex[i] = t; res();
        };
        img.onerror = () => { this.loading[i] = null; rej(new Error('Panorama failed to load')); };
        img.src = this.scenes[i].pano.replace('.webp', this.file);
      });
      return (this.loading[i] = Promise.all([image, this.compiled]));
    }
    async go(i) {
      this.want = i;
      await this.load(i);
      if (this.want !== i || i === this.index && this.next < 0) return;
      if (this.next >= 0) { this.index = this.next; this.next = -1; this.mix = 0; }
      if (i === this.index) return this.draw();
      if (this.reduced) { this.index = i; return this.draw(); }
      this.next = i; this.mix = 0;
      if (!this.running) this.draw();
    }
    pass(i, top, twist) {
      const { gl, u } = this, s = this.scenes[i];
      if (top) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      gl.uniform1f(u.uTop, top ? 1 : 0); gl.uniform1f(u.uTwist, twist);
      gl.uniform1f(u.uH, s.horizon); gl.uniform1f(u.uSway, s.sway || 0);
      gl.uniform3fv(u.uSky, s.sky); gl.uniform3fv(u.uWater, s.water || [0, 0, 0]); gl.uniform4fv(u.uDust, s.dust || [0, 0, 0, 0]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // phones have little graphics memory: keep only the place on show and the one after it
    tidy() {
      const n = this.scenes.length;
      this.tex.forEach((t, i) => {
        if (!t || i === this.index || i === (this.index + 1) % n || i === this.want) return;
        this.gl.deleteTexture(t); this.tex[i] = null; this.loading[i] = null;
      });
    }
    draw() {
      if (!this.ready || !this.tex[this.index]) return;
      const { gl, u, canvas: c } = this, t = Math.min(Math.max(this.progress, 0), 1);
      gl.viewport(0, 0, c.width, c.height);
      const portrait = c.width < c.height;
      const R0 = this.opts.radius ? this.opts.radius * Math.min(c.width, c.height) : (portrait ? c.width * .29 : c.height * .28);
      // settle on the photo's own framing as it opens
      const near = Math.round(this.rot), k = t * t * (3 - 2 * t);
      gl.uniform2f(u.uRes, c.width, c.height); gl.uniform1f(u.uT, t); gl.uniform1f(u.uTime, this.time || 0);
      gl.uniform1f(u.uRot, (this.rot - near) * (1 - k) + (this.scenes[this.index].pan || 0) * k * (portrait ? 1 : 0));
      gl.uniform1f(u.uR0, R0); gl.uniform1f(u.uTexW, this.texW);
      gl.uniform2f(u.uShift, this.shift[0] * this.dpr, this.shift[1] * this.dpr);
      const lift = this.opts.lift ? this.opts.lift(portrait) : [portrait ? .13 : .04, portrait ? 0 : .1];
      gl.uniform2f(u.uLift, lift[0] * c.height, lift[1] * c.width);
      const m = this.next >= 0 ? this.mix : 0, e = m * m * (3 - 2 * m);
      gl.uniform1f(u.uMix, m); gl.uniform1f(u.uDip, 1 - .16 * Math.sin(Math.PI * m) * (1 - t));
      this.pass(this.index, false, e * .22);
      if (m > 0) this.pass(this.next, true, (e - 1) * .22);
      if (!this.live) { this.live = true; c.classList.add('is-live'); }
    }
    start() {
      if (this.running || this.reduced) return this.draw();
      this.running = true; let last = performance.now();
      const frame = (now) => {
        if (!this.running) return;
        const dt = Math.min((now - last) / 1000, .05); last = now;
        // slow machine: draw fewer pixels rather than drop frames
        this.pace = (this.pace || .016) * .96 + dt * .04;
        if (this.pace > .034 && (this.quality || 1) > .5) { this.quality = (this.quality || 1) * .75; this.pace = .016; this.resize(); }
        this.time = (this.time || 0) + dt;
        this.rot += dt * .012 + this.spin * dt; this.spin *= Math.pow(.12, dt);
        this.shift[0] += (this.aim[0] - this.shift[0]) * Math.min(dt * 4, 1); this.shift[1] += (this.aim[1] - this.shift[1]) * Math.min(dt * 4, 1);
        if (this.next >= 0) { this.mix += dt / 1.3; if (this.mix >= 1) { this.index = this.next; this.next = -1; this.mix = 0; this.tidy(); } }
        this.draw(); this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    }
    stop() { this.running = false; cancelAnimationFrame(this.raf); }
  }
  window.IvoryPlanet = IvoryPlanet;
})();
