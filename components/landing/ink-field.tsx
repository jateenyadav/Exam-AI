"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";

/**
 * The hero ground: blue ballpoint and a thread of red pen ink spreading through water, drawn by one fragment shader.
 * The pointer swirls it and drags plumes along with it; with no pointer (touch, or before the first move) a slow
 * phantom stir keeps it moving. Every element marked `data-ink-guard` in the hero is measured each frame, and the
 * shader clamps the ink's luminance under it (a ceiling on dark, a floor on paper), so text over the ink keeps at
 * least 4.5:1 contrast in every frame. Half resolution, 30 fps, paused off screen and in a hidden tab, one still
 * frame under reduced motion, and a CSS gradient underneath for when WebGL is missing or fails.
 */
const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform vec2 v;uniform float e;
uniform vec3 bg;uniform vec3 c1;uniform vec3 c2;uniform vec3 c3;uniform float k;uniform float dk;
uniform vec4 g[8];uniform float gv[8];uniform float fe;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,-.6,.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.02;a*=.5;}return v;}
void main(){
vec2 fc=gl_FragCoord.xy;
vec2 uv=fc/r;
vec2 p=(fc-.5*r)/r.y;
float tt=t*.06;
vec2 mm=(m-.5)*vec2(r.x/r.y,1.);
vec2 d=p-mm;
float fall=exp(-dot(d,d)*6.);
float an=fall*(1.1+2.6*e);
float cs=cos(an),sn=sin(an);
p=mm+mat2(cs,-sn,sn,cs)*d;
p-=v*fall*1.1;
p.y-=tt*.35;
vec2 q=vec2(fbm(p*1.4+vec2(0.,tt)),fbm(p*1.4+vec2(5.2,1.3)-tt));
vec2 w=vec2(fbm(p*1.7+3.*q+vec2(1.7,9.2)+tt*.6),fbm(p*1.7+3.*q+vec2(8.3,2.8)-tt*.45));
float f=fbm(p*1.15+2.7*w+vec2(tt*.3,0.));
f+=fall*(.08+.22*e);
float ink=smoothstep(.36,.78,f);
float core=smoothstep(.62,.93,f);
float edge=smoothstep(.035,0.,abs(f-.57));
float red=smoothstep(.56,.8,w.x)*smoothstep(.35,.75,q.y);
vec3 col=mix(bg,c2,ink*k);
col=mix(col,c3,red*ink*.9*k);
col=mix(col,mix(c1,c3,red*.7),core*k);
col+=mix(c1,c3,red)*edge*.45*k;
col+=mix(c1,c3,.25)*fall*(.12+.55*e)*k;
col=mix(bg,col,.5+.5*smoothstep(0.,.3,uv.y));
col+=(h(fc+fract(t))-.5)*(2./255.);
col=clamp(col,0.,1.);
float lim=dk>.5?1.:0.;
for(int i=0;i<8;i++){vec4 b=g[i];vec2 o=max(max(b.xy-fc,fc-b.zw),0.);float in_=1.-smoothstep(0.,fe,length(o));
lim=dk>.5?min(lim,pow(gv[i],in_)):max(lim,gv[i]*in_);}
vec3 lin=pow(col,vec3(2.2));float L=dot(lin,vec3(.2126,.7152,.0722));
if(dk>.5){if(L>lim)lin*=lim/L;}else{if(L<lim)lin=mix(lin,vec3(1.),(lim-L)/max(1.-L,.001));}
gl_FragColor=vec4(pow(lin,vec3(1./2.2)),1.);
}`;

/** `g1` limits luminance under full-colour text (`data-ink-guard="1"`), `g2` under muted small text (`="2"`). */
type Palette = { bg: number[]; c1: number[]; c2: number[]; c3: number[]; k: number; dark: boolean; g1: number; g2: number };
// Dark: text #ECEEF2-ish (L 0.84) needs ink L <= 0.148 for 4.5:1; the hero's lifted muted text (L ~0.58, see
// `.ink-hero` in landing.css) needs <= 0.09. Margins kept.
const DARK: Palette = { bg: [0.031, 0.035, 0.047], c1: [0.36, 0.74, 1.0], c2: [0.06, 0.2, 0.72], c3: [0.92, 0.16, 0.2], k: 1, dark: true, g1: 0.085, g2: 0.05 };
// Paper: ink text (L 0.006) needs paper L >= 0.202; the hero's deepened muted text (L ~0.04) needs >= 0.37.
const LIGHT: Palette = { bg: [0.965, 0.961, 0.945], c1: [0.1, 0.36, 0.86], c2: [0.55, 0.72, 0.98], c3: [0.86, 0.2, 0.22], k: 0.8, dark: false, g1: 0.3, g2: 0.45 };

export function InkField({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const palette = useRef<Palette>(DARK);
  const redraw = useRef<() => void>(() => {});
  const [ok, setOk] = useState(false);

  useEffect(() => {
    palette.current = resolvedTheme === "light" ? LIGHT : DARK;
    redraw.current();
  }, [resolvedTheme]);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    // A fresh canvas per mount, so a StrictMode re-run never picks up a context the last cleanup released.
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) return;
    host.appendChild(canvas);
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return void canvas.remove();
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return void canvas.remove();
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const uR = u("r"), uT = u("t"), uM = u("m"), uV = u("v"), uE = u("e"), uBg = u("bg"), uC1 = u("c1"), uC2 = u("c2"), uC3 = u("c3"), uK = u("k"), uDk = u("dk");
    const uG = u("g"), uGv = u("gv"), uFe = u("fe");
    const scope = host.closest("section") ?? document.body;
    const rects = new Float32Array(32);
    const limits = new Float32Array(8);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    // Start at half resolution; a slow device (or a CPU renderer) drops to a third and 15 fps, and a very slow one
    // keeps a still frame.
    let scale = 0.5;
    let frameGap = 33;
    let w = 0, h = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width * scale));
      h = Math.max(1, Math.round(rect.height * scale));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      draw(last);
    };
    const mouse = { x: 0.72, y: 0.62, tx: 0.72, ty: 0.62, vx: 0, vy: 0, e: 0, moved: false };
    let last = 12;
    // Text boxes in canvas pixels (GL origin bottom-left), padded, so the shader can hold contrast under them.
    const guard = () => {
      const p = palette.current;
      const c = canvas.getBoundingClientRect();
      const sx = w / Math.max(1, c.width), sy = h / Math.max(1, c.height);
      // The hero's own text, plus the floating nav (it sits outside the section but over the ink).
      const els = Array.from(scope.querySelectorAll<HTMLElement>("[data-ink-guard]"))
        .concat(Array.from(document.querySelectorAll<HTMLElement>("header [data-ink-guard]")))
        .slice(0, 8);
      rects.fill(-1e5);
      limits.fill(p.dark ? 1 : 0);
      els.forEach((el, i) => {
        const b = el.getBoundingClientRect();
        if (b.width < 1 || b.height < 1) return;
        const pad = 18;
        rects[i * 4] = (b.left - c.left - pad) * sx;
        rects[i * 4 + 1] = (c.bottom - b.bottom - pad) * sy;
        rects[i * 4 + 2] = (b.right - c.left + pad) * sx;
        rects[i * 4 + 3] = (c.bottom - b.top + pad) * sy;
        limits[i] = el.dataset.inkGuard === "2" ? p.g2 : p.g1;
      });
      gl.uniform4fv(uG, rects);
      gl.uniform1fv(uGv, limits);
      // A wide smoothstep falloff (in canvas pixels) so a guard reads as a soft vignette, never a box.
      gl.uniform1f(uFe, 110 * sx);
    };
    const draw = (time: number) => {
      const p = palette.current;
      gl.uniform2f(uR, w, h);
      gl.uniform1f(uT, time);
      gl.uniform2f(uM, mouse.x, mouse.y);
      gl.uniform2f(uV, mouse.vx, mouse.vy);
      gl.uniform1f(uE, mouse.e);
      gl.uniform3fv(uBg, p.bg);
      gl.uniform3fv(uC1, p.c1);
      gl.uniform3fv(uC2, p.c2);
      gl.uniform3fv(uC3, p.c3);
      gl.uniform1f(uK, p.k);
      gl.uniform1f(uDk, p.dark ? 1 : 0);
      guard();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    redraw.current = () => draw(last);

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    setOk(true);

    if (reduce) {
      draw(last);
      return () => {
        ro.disconnect();
        redraw.current = () => {};
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
      };
    }

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = (e.clientX - rect.left) / rect.width;
      mouse.ty = 1 - (e.clientY - rect.top) / rect.height;
      mouse.moved = true;
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });

    let raf = 0, prev = 0, samples = 0, cost = 0;
    const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden || now - prev < frameGap) return;
      prev = now;
      last = 12 + (now - start) / 1000;
      if (!mouse.moved) {
        // A slow phantom stir until (or instead of) a real pointer.
        mouse.tx = 0.62 + 0.26 * Math.sin(last * 0.23);
        mouse.ty = 0.6 + 0.2 * Math.sin(last * 0.31 + 1.3);
      }
      const px = mouse.x, py = mouse.y;
      mouse.x += (mouse.tx - mouse.x) * 0.08;
      mouse.y += (mouse.ty - mouse.y) * 0.08;
      const aspect = w / Math.max(1, h);
      // Velocity in shader units, eased, and an energy that rises with speed and fades out.
      mouse.vx += ((mouse.x - px) * aspect * 9 - mouse.vx) * 0.2;
      mouse.vy += ((mouse.y - py) * 9 - mouse.vy) * 0.2;
      const len = Math.hypot(mouse.vx, mouse.vy);
      if (len > 0.6) {
        mouse.vx *= 0.6 / len;
        mouse.vy *= 0.6 / len;
      }
      mouse.e = Math.min(1, Math.max(mouse.e * 0.94, len * 2.2));
      const t0 = performance.now();
      draw(last);
      if (samples < 6) {
        gl.finish();
        cost += performance.now() - t0;
        if (++samples === 6) {
          const avg = cost / 6;
          if (avg > 45) {
            cancelAnimationFrame(raf);
            raf = 0;
          } else if (avg > 12) {
            scale = 0.33;
            frameGap = 66;
            resize();
          }
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      redraw.current = () => {};
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  return (
    <div aria-hidden className={className}>
      <div className="ink-fallback absolute inset-0" />
      <div ref={ref} className={`absolute inset-0 transition-opacity duration-1000 ${ok ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
