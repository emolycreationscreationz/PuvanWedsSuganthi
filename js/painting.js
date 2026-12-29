/* Living paintings: draws each page's artwork with WebGL so that leaves and
   garlands sway, water ripples, lamps flicker and the kolam draws itself.
   mask-*.png: red = sway, green = water or kolam, blue = flame.
   If WebGL is unavailable, the plain CSS artwork underneath stays visible. */
(() => {
  const ART_W = 1125;
  // a: height of the fixed top part, b: height of the fixed bottom part (artwork pixels, same as style.css)
  const SPEC = {
    couple:  { h: 3000, a: 3000, b: 0,   kolam: [575, 1215], sky: 0 },
    venue:   { h: 2000, a: 60,   b: 1400, kolam: [565, 1890], sky: 700 },
    rsvp:    { h: 2000, a: 780,  b: 560,  sky: 0 },
    closing: { h: 2000, a: 60,   b: 1000, water: 1, sky: 1150 }
  };
  const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
  const FRAG = `
precision highp float;
uniform sampler2D I,M,C;
uniform vec2 R,S,Kc,Bc;            // canvas size, fixed parts, kolam centre
uniform float T,K,Z,Water,Kolam,Sky,P,AH,Up;   // Up: how far the picture is moved up
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.x;
  float H=R.y/R.x;
  vec2 c=vec2(.5,H*.5); p=(p-c)/Z+c;
  float v=p.y+Up;
  if(p.y>H-S.y) v=AH-(H-p.y);
  else if(v>S.x) v=mix(S.x,AH-S.y,(p.y-S.x)/max(H-S.x-S.y,.001));
  vec2 q=vec2(p.x,v), k=vec2(1.,1./AH);
  vec3 m=texture2D(M,q*k).rgb;
  vec2 d=vec2(0.);
  float w=sin(T*.9+q.y*2.5+q.x*3.)+.45*sin(T*1.7+q.x*7.)+.25*sin(T*2.9+q.y*9.);
  d+=m.r*vec2(.0062*w,.0026*sin(T*1.1+q.x*6.));
  float fl=m.b*m.b;
  d+=fl*vec2(.0022*sin(T*8.+q.y*55.+q.x*40.),.0016*sin(T*11.+q.x*70.));
  if(Water>.5) d+=m.g*vec2(.0024*sin(q.y*150.+T*1.8)+.0012*sin(q.y*70.-T*1.1),.0007*sin(q.x*60.+T));
  float s=Sky>0.?1.-smoothstep(Sky*.6,Sky,q.y):0.;
  d+=s*vec2(.02*sin(T*.13+q.y*3.),.005*sin(T*.17+q.x*4.));
  vec3 col=texture2D(I,(q+d)*k).rgb;
  if(Kolam>.5 && m.g>.004){
    vec2 e=(q-Kc)*vec2(1.,1.7);
    float r=length(e)+.09*(atan(e.y,e.x)/6.283+.5), f=K*1.05;
    float on=1.-smoothstep(f-.04,f,r);
    float line=smoothstep(.0,.16,dot(col-texture2D(C,q*k).rgb,vec3(.333)));
    col=mix(col,texture2D(C,q*k).rgb,(1.-on)*smoothstep(.0,.35,m.g));
    float spark=exp(-pow((r-f+.03)*16.,2.))*step(K,.995);
    float sweep=exp(-pow((r-mod(T*.16,2.2))*11.,2.))*.5*step(.995,K);
    col+=line*m.g*(spark*.9*on+sweep)*vec3(1.,.78,.36);
  }
  float n=.55+.25*sin(T*7.3+q.x*31.)+.2*sin(T*12.7+q.x*53.+q.y*11.);
  col+=m.b*vec3(1.,.55,.16)*(.05+.17*n);
  if(Water>.5){
    float g=sin(q.x*170.+T*1.3+sin(q.y*90.+T))*sin(q.y*310.-T*2.1);
    col+=m.g*smoothstep(.86,1.,g)*vec3(.5,.42,.25);
  }
  // Arriving page: colour soaks into the paper from the middle, with an uneven watercolour edge
  float a=1.;
  if(P<1.){
    vec2 s=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.x;
    float n=noise(s*3.)*.55+noise(s*7.+9.)*.28+noise(s*17.)*.17;
    float reach=length((s-Bc)*vec2(1.,.72))*.62+n*.62;
    float f=P*2.05-.45;
    a=1.-smoothstep(f,f+.42,reach);
    col+=.07*a*(1.-a)*4.*vec3(1.,.9,.8);
  }
  gl_FragColor=vec4(col*a,a);
}`;

  const load = src => new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src;
  });

  class Painting {
    constructor(page) {
      this.page = page; this.name = page.dataset.art; this.spec = SPEC[this.name];
      this.host = page.querySelector(".art"); this.words = page.querySelector(".content"); this.kolamAt = 0; this.ready = false;
      this.shown = 1; this.leaving = 0; this.view = [.5, .8]; // set every frame by main.js
    }
    async init() {
      const n = this.name, blank = document.createElement("canvas"); blank.width = blank.height = 1;
      const [img, mask, clean] = await Promise.all([
        load(`assets/${n}.webp`), load(`assets/mask-${n}.png`), this.spec.kolam ? load(`assets/clean-${n}.webp`) : blank]);
      const cv = this.cv = document.createElement("canvas");
      const gl = this.gl = cv.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
      if (!gl) throw Error("no webgl");
      const pr = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
        gl.attachShader(pr, sh);
      }
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "p");
      gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
      const u = this.u = {};
      for (const k of ["I", "M", "C", "R", "S", "Kc", "Bc", "P", "AH", "Up", "T", "K", "Z", "Water", "Kolam", "Sky"]) u[k] = gl.getUniformLocation(pr, k);
      [img, mask, clean].forEach((im, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      });
      const s = this.spec, kc = s.kolam || [0, 0];
      gl.uniform1i(u.I, 0); gl.uniform1i(u.M, 1); gl.uniform1i(u.C, 2);
      gl.uniform2f(u.S, s.a / ART_W, s.b / ART_W); gl.uniform2f(u.Kc, kc[0] / ART_W, kc[1] / ART_W);
      gl.uniform1f(u.AH, s.h / ART_W);
      gl.uniform1f(u.Water, s.water ? 1 : 0); gl.uniform1f(u.Kolam, s.kolam ? 1 : 0); gl.uniform1f(u.Sky, s.sky / ART_W);
      cv.addEventListener("webglcontextlost", () => { this.ready = false; cv.remove(); this.host.classList.remove("live"); });
      this.ready = true; this.resize(); this.draw(0); this.host.append(cv); this.host.classList.add("live");
    }
    resize() {
      if (!this.ready) return;
      const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.host.clientWidth * d), h = Math.round(this.host.clientHeight * d);
      const up = this.name === "couple" ? -this.words.offsetTop / this.host.clientWidth : 0;
      if (w && (this.up !== up || this.cv.width !== w || this.cv.height !== h)) {
        this.up = up; this.cv.width = w; this.cv.height = h; this.gl.viewport(0, 0, w, h); this.draw(this.last || 0);
      }
    }
    draw(t) {
      this.last = t;
      const { gl, u, spec } = this;
      const k = this.kolamAt ? Math.min(Math.max((t - this.kolamAt) / 4.2, 0), 1) : 0;
      gl.uniform2f(u.R, this.cv.width, this.cv.height);
      gl.uniform1f(u.Up, this.up || 0); gl.uniform1f(u.T, t); gl.uniform1f(u.P, this.shown); gl.uniform2f(u.Bc, this.view[0], this.view[1]); gl.uniform1f(u.Z, 1 + .1 * Math.pow(1 - this.shown, 2) + .05 * this.leaving);
      gl.uniform1f(u.K, spec.kolam ? k * k * (3 - 2 * k) : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  window.Painting = Painting;
})();
