// Пиала сверху: роспись рисуется на холсте, чай с волнами считает видеокарта.
const TAU = Math.PI * 2;
const COBALT = '#1b1d86', DEEP = '#12135c', GOLD = '#c39a4a', WHITE = '#fbfcff';

export function drawBowl(S = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d'); c.translate(S / 2, S / 2);
  const R = S * 0.485;
  const ring = (r, w, col) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  const disc = (r, fill) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = fill; c.fill(); };

  disc(R, WHITE);
  const g = c.createRadialGradient(0, 0, R * 0.7, 0, 0, R);
  g.addColorStop(0, DEEP); g.addColorStop(0.25, COBALT); g.addColorStop(0.85, '#23259c'); g.addColorStop(1, DEEP);
  disc(R * 0.985, g);

  // хлопковые коробочки и завитки
  const N = 10, mid = R * 0.862, u = R * 0.25;
  const curl = (m) => {
    c.save(); c.scale(m, 1); c.beginPath();
    c.moveTo(-u * 0.1, u * 0.4);
    c.bezierCurveTo(u * 0.34, u * 0.44, u * 0.62, u * 0.1, u * 0.5, -u * 0.2);
    c.bezierCurveTo(u * 0.42, -u * 0.44, u * 0.08, -u * 0.42, u * 0.06, -u * 0.18);
    c.bezierCurveTo(u * 0.05, -u * 0.02, u * 0.24, u * 0.02, u * 0.28, -u * 0.1);
    c.bezierCurveTo(u * 0.36, u * 0.12, u * 0.14, u * 0.26, -u * 0.1, u * 0.4);
    c.fillStyle = WHITE; c.fill(); c.lineWidth = u * 0.022; c.strokeStyle = GOLD; c.stroke(); c.restore();
  };
  const boll = () => {
    const L = [[-0.25, 0.04, 0.17], [0.25, 0.04, 0.17], [-0.15, -0.2, 0.17], [0.15, -0.2, 0.17], [0, -0.02, 0.2]];
    c.fillStyle = GOLD; for (const [x, y, r] of L) { c.beginPath(); c.arc(x * u, y * u, (r + 0.024) * u, 0, TAU); c.fill(); }
    c.fillStyle = WHITE; for (const [x, y, r] of L) { c.beginPath(); c.arc(x * u, y * u, r * u, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(-0.2 * u, 0.16 * u); c.quadraticCurveTo(0, 0.46 * u, 0.2 * u, 0.16 * u); c.fill();
    c.strokeStyle = COBALT; c.lineWidth = u * 0.028; c.lineCap = 'round';
    for (const [x, y] of [[-0.26, 0], [-0.14, -0.22], [0.14, -0.22], [0.26, 0]]) { c.beginPath(); c.moveTo(0, 0.24 * u); c.quadraticCurveTo(x * u * 0.35, y * u * 0.4, x * u, y * u); c.stroke(); }
    c.fillStyle = COBALT; c.beginPath(); c.arc(0, 0.26 * u, 0.05 * u, 0, TAU); c.fill();
  };
  for (let i = 0; i < N; i++) {
    c.save(); c.rotate((i / N) * TAU); c.translate(0, -mid); boll(); c.restore();
    c.save(); c.rotate(((i + 0.5) / N) * TAU); c.translate(0, -mid); curl(1); curl(-1);
    c.fillStyle = GOLD; c.beginPath(); c.arc(0, -u * 0.36, u * 0.035, 0, TAU); c.fill(); c.restore();
  }
  ring(R * 0.988, R * 0.022, GOLD); ring(R * 0.993, R * 0.006, '#f3dfa9');

  // белое нутро с тенью от стенки
  const inner = R * 0.735;
  disc(inner, WHITE);
  const sh = c.createRadialGradient(R * 0.1, R * 0.13, inner * 0.25, 0, 0, inner);
  sh.addColorStop(0, 'rgba(120,132,180,0)'); sh.addColorStop(0.72, 'rgba(110,122,175,.10)'); sh.addColorStop(1, 'rgba(60,70,130,.42)');
  disc(inner, sh); ring(inner, R * 0.012, GOLD); ring(inner - R * 0.03, R * 0.005, 'rgba(27,29,134,.55)');

  // розетка на дне
  for (let i = 0; i < 8; i++) {
    c.save(); c.rotate((i / 8) * TAU); c.fillStyle = COBALT; c.beginPath(); c.moveTo(0, -R * 0.055);
    c.bezierCurveTo(R * 0.07, -R * 0.1, R * 0.05, -R * 0.2, 0, -R * 0.24); c.bezierCurveTo(-R * 0.05, -R * 0.2, -R * 0.07, -R * 0.1, 0, -R * 0.055); c.fill();
    c.fillStyle = WHITE; c.beginPath(); c.ellipse(0, -R * 0.15, R * 0.012, R * 0.04, 0, 0, TAU); c.fill();
    c.rotate(TAU / 16); c.fillStyle = GOLD; c.beginPath(); c.arc(0, -R * 0.215, R * 0.013, 0, TAU); c.fill(); c.restore();
  }
  disc(R * 0.045, COBALT); disc(R * 0.018, WHITE); ring(R * 0.285, R * 0.008, COBALT); ring(R * 0.305, R * 0.003, GOLD);

  // блики глазури
  c.save(); c.globalCompositeOperation = 'screen'; c.filter = `blur(${S * 0.006}px)`; c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = R * 0.035; c.beginPath(); c.arc(0, 0, R * 0.93, -2.55, -1.95); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = R * 0.05; c.beginPath(); c.arc(0, 0, R * 0.9, 0.45, 0.95); c.stroke(); c.restore();
  return cv;
}

const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D bowl;uniform float T,L;uniform vec4 D[8];
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.28+n(p*4.3+3.)*.17;}
void main(){
  vec2 p=v; float r=length(p),e=fwidthSafe;
  float inB=1.-smoothstep(.965,.965+e,r);
  float Rt=.695*sqrt(clamp(L,0.,1.)); vec2 g=vec2(0.);
  for(int i=0;i<8;i++){vec2 d=p-D[i].xy;float l=length(d)+1e-3,t=T-D[i].z;if(t>0.&&t<5.){float w=l-t*.42;float env=exp(-w*w*70.)*exp(-t*1.15)*D[i].w/(1.+l*2.);g+=d/l*env*sin(w*44.);}}
  g+=.012*vec2(n(p*3.+T*.25)-.5,n(p*3.-T*.22+9.)-.5);
  vec4 col; float tea=(1.-smoothstep(Rt-e*1.5,Rt,r))*step(.002,L);
  float dep=L*(.28+1.05*(1.-pow(r/max(Rt,.001),2.)));
  vec2 q=p+g*(.16+.22*dep);
  vec3 b0=texture2D(bowl,p*.5+.5).rgb,b1=texture2D(bowl,q*.5+.5).rgb;
  vec3 c=b1*exp(-dep*vec3(.52,1.6,3.7));
  c+=vec3(.20,.045,.0)*dep*.35;
  vec3 nn=normalize(vec3(-g*7.,1.));
  float sp=pow(max(dot(reflect(-normalize(vec3(-.45,.6,.9)),nn),vec3(0.,0.,1.)),0.),36.);
  vec2 wq=p+g*2.6-vec2(-.27,.33); wq=mat2(.92,.39,-.39,.92)*wq;
  float win=(1.-smoothstep(.085,.115,abs(wq.x)))*(1.-smoothstep(.12,.16,abs(wq.y)))*smoothstep(.004,.016,abs(wq.x))*smoothstep(.004,.016,abs(wq.y+.01));
  c+=vec3(1.,.96,.88)*(win*.34*smoothstep(.35,.8,L)+(sp-.16)*.5*step(.16,sp));
  float men=smoothstep(Rt-.03,Rt-.006,r)*tea; c=mix(c,vec3(.98,.74,.36),men*.55);
  vec3 base=mix(b0,c,tea);
  vec2 sq=vec2(p.x*2.2+.35*sin(p.y*2.5-T*.5),p.y*1.25-T*.34);
  float st=smoothstep(.46,.86,fbm(sq*1.6))*smoothstep(.72,.1,r)*smoothstep(.3,.9,L)*.42;
  base=mix(base,vec3(1.),st);
  float sd=(1.-smoothstep(.86,1.02,length(p-vec2(.015,-.03))))*.42;
  gl_FragColor=vec4(mix(vec3(.02,.02,.14)*sd,base,inB),max(inB,sd));
}`;

export function mountPiala(canvas, { onReady } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bowl = drawBowl(1024);
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return still(canvas, bowl, onReady);
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : (console.warn(gl.getShaderInfoLog(o)), null); };
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(Math.min(canvas.clientWidth * d, 1200)); if (w && canvas.width !== w) { canvas.width = canvas.height = w; gl.viewport(0, 0, w, w); } };
  size();
  const vs = mk(gl.VERTEX_SHADER, VS), fs = mk(gl.FRAGMENT_SHADER, FS.replace('fwidthSafe', '.004'));
  const pr = gl.createProgram(); if (!vs || !fs) return still(canvas, bowl, onReady);
  gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bowl); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const uT = gl.getUniformLocation(pr, 'T'), uL = gl.getUniformLocation(pr, 'L'), uD = gl.getUniformLocation(pr, 'D');
  const drops = new Float32Array(32).fill(0); for (let i = 0; i < 8; i++) drops[i * 4 + 2] = -99;
  let k = 0, t0 = performance.now(), seen = true, raf = 0, pour = calm ? -9 : 0.5, nextDrop = 0, ready = false;
  const now = () => (performance.now() - t0) / 1000;
  const drop = (x, y, s) => { const i = (k++ % 8) * 4; drops[i] = x; drops[i + 1] = y; drops[i + 2] = now(); drops[i + 3] = s; };
  const frame = () => {
    raf = 0; const t = now(); size();
    const f = Math.min(Math.max((t - pour) / 2.6, 0), 1), level = calm ? 1 : 1 - Math.pow(1 - f, 2.2);
    if (!calm) {
      if (f > 0.02 && f < 0.97 && t > nextDrop) { drop(0.06 * Math.sin(t * 9), 0.05 * Math.cos(t * 7), 0.75); nextDrop = t + 0.16; }
      else if (f >= 1 && t > nextDrop) { drop((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, 0.45); nextDrop = t + 3.4 + Math.random() * 2; }
    }
    if (f >= 0.55 && !ready) { ready = true; onReady?.(); }
    gl.uniform1f(uT, t); gl.uniform1f(uL, level); gl.uniform4fv(uD, drops); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (seen && !document.hidden && !calm) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake); addEventListener('resize', wake);
  let last = 0;
  const touch = (e) => {
    const b = canvas.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = 1 - ((e.clientY - b.top) / b.height) * 2;
    if (Math.hypot(x, y) > 0.68 || now() - last < 0.07) return; last = now(); drop(x, y, e.type === 'pointerdown' ? 1.5 : 0.7); wake();
    canvas.dispatchEvent(new Event('stirred'));
  };
  if (!calm) { canvas.addEventListener('pointerdown', touch); canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' || e.pressure) touch(e); }); }
  if (calm) { ready = true; onReady?.(); }
  wake();
}

function still(canvas, bowl, onReady) {
  canvas.width = canvas.height = 1024; const c = canvas.getContext('2d'); if (!c) return onReady?.();
  c.drawImage(bowl, 0, 0); const g = c.createRadialGradient(512, 512, 40, 512, 512, 345);
  g.addColorStop(0, 'rgba(120,30,0,.93)'); g.addColorStop(0.8, 'rgba(190,80,10,.86)'); g.addColorStop(1, 'rgba(240,170,60,.8)');
  c.fillStyle = g; c.beginPath(); c.arc(512, 512, 345, 0, TAU); c.fill(); onReady?.();
}
