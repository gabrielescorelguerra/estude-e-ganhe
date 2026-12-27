/* Cenas do modo zen: fotos com licença livre, animadas na hora por um shader (água, chuva, neve, estrelas, nuvens). */
import { useEffect, useRef } from 'react';
import type { Bed, Music } from '../../../src/audio/ambient';
import pier from './cenas/pier.jpg'; import pierP from './cenas/pier-p.jpg';
import mar from './cenas/mar.jpg'; import marP from './cenas/mar-p.jpg';
import mata from './cenas/mata.jpg'; import mataP from './cenas/mata-p.jpg';
import noite from './cenas/noite.jpg'; import noiteP from './cenas/noite-p.jpg';
import lago from './cenas/lago.jpg'; import lagoP from './cenas/lago-p.jpg';
import neve from './cenas/neve.jpg'; import neveP from './cenas/neve-p.jpg';

export interface Cena { id: string; nome: string; foto?: string; mini?: string; modo: number; foco: number; musica: Music; fundo: Bed; credito?: string }
export const CENAS: Cena[] = [
  { id: 'estado', nome: 'Estado', modo: 0, foco: 0.5, musica: 'pad', fundo: 'nenhum' },
  { id: 'pier', nome: 'Píer', foto: pier, mini: pierP, modo: 1, foco: 0.5, musica: 'padsinos', fundo: 'ondas', credito: 'Unsplash (CC0)' },
  { id: 'mar', nome: 'Mar', foto: mar, mini: marP, modo: 2, foco: 0.5, musica: 'nenhuma', fundo: 'ondas', credito: 'Nattu Adnan, Unsplash' },
  { id: 'mata', nome: 'Chuva', foto: mata, mini: mataP, modo: 3, foco: 0.62, musica: 'pad', fundo: 'chuva', credito: 'Unsplash' },
  { id: 'noite', nome: 'Noite', foto: noite, mini: noiteP, modo: 4, foco: 0.5, musica: 'sinos', fundo: 'vento', credito: 'Pexels' },
  { id: 'lago', nome: 'Lago', foto: lago, mini: lagoP, modo: 5, foco: 0.55, musica: 'padsinos', fundo: 'vento', credito: 'Peter Thomas, Unsplash' },
  { id: 'neve', nome: 'Neve', foto: neve, mini: neveP, modo: 6, foco: 0.42, musica: 'pad', fundo: 'marrom', credito: 'Unsplash (CC0)' },
];

const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D f;uniform vec2 r;uniform float ia,t,fx;uniform int m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fb(vec2 p){return n(p)*.6+n(p*2.1+7.)*.3+n(p*4.3+3.)*.1;}
float chuva(vec2 p,float e,float v){p.x+=p.y*.06;p*=vec2(e,e*.09);float c=floor(p.x);p.y+=t*v+h(vec2(c,3.))*40.;float l=floor(p.y);vec2 k=fract(p);float on=step(.72,h(vec2(c,l)));return on*smoothstep(.5,.0,abs(k.x-.5)*7.)*smoothstep(0.,.35,k.y)*smoothstep(.5,.36,k.y);}
float flocos(vec2 p,float e,float v){p=p*e+vec2(sin(t*.25+p.y*2.)*.35,t*v);vec2 c=floor(p),k=fract(p)-.5;vec2 o=vec2(h(c),h(c+9.))*.6-.3;return smoothstep(.09,.02,length(k-o))*step(.55,h(c+4.));}
void main(){
 float a=r.x/r.y;vec2 s=a>ia?vec2(1.,ia/a):vec2(a/ia,1.);float z=1.-.035*(.5-.5*cos(t*.05));
 vec2 u=(vec2(q.x,1.-q.y)-.5)*s*z;u.x+=clamp(fx,s.x*.5,1.-s.x*.5);u.y+=.5;
 vec2 v=u;vec2 w=vec2(q.x*a,1.-q.y);vec3 add=vec3(0.);
 if(m==1){float d=(u.y-.462)/.538;float l=mix(.455,.10,d),R=mix(.56,.97,d);float agua=smoothstep(.0,.05,d)*(1.-smoothstep(l-.02,l+.0,u.x)*(1.-smoothstep(R,R+.02,u.x)))*(1.-smoothstep(.33,.35,u.x)*(1.-smoothstep(.57,.59,u.x))*(1.-smoothstep(.56,.60,u.y)));
  float g=.0015+.009*max(d,0.);v.x+=agua*g*(fb(vec2(u.x*14.,u.y*70.-t*.7))-.5)*2.;v.y+=agua*g*1.6*(fb(vec2(u.x*9.+t*.25,u.y*46.-t*1.1))-.5)*2.;
  add+=agua*vec3(.9,.7,.75)*.10*smoothstep(.66,.9,fb(vec2(u.x*16.,u.y*110.-t*1.2)));
  float ceu=1.-smoothstep(.36,.43,u.y);v.x+=ceu*.010*sin(t*.06);v+=ceu*.006*(vec2(fb(u*4.+t*.04),fb(u*4.+9.-t*.03))-.5);}
 if(m==2){float b=smoothstep(.12,.4,u.y)*(1.-smoothstep(.62,.8,u.y));float vai=sin(t*.42+n(vec2(u.x*3.,2.))*2.5);v.y+=b*.020*vai+b*.010*(fb(vec2(u.x*8.+t*.12,u.y*8.-t*.2))-.5);
  float ag=1.-smoothstep(.35,.6,u.y);v+=ag*.010*(vec2(fb(u*9.+t*.22),fb(u*9.+5.-t*.18))-.5);}
 if(m==3){v.x+=.0035*sin(t*.7+u.y*7.)*smoothstep(.1,.5,u.x);v.y+=.002*sin(t*.9+u.x*9.);add+=vec3(.75,.9,.85)*(.16*chuva(w,46.,2.6)+.09*chuva(w+3.7,80.,2.1));}
 if(m==4){float ceu=1.-smoothstep(.26,.40,u.y);vec2 c=floor(u*vec2(90.,60.)),k=fract(u*vec2(90.,60.))-.5;float e=step(.975,h(c));add+=ceu*e*smoothstep(.16,.0,length(k-vec2(h(c+1.),h(c+2.))*.5+.25))*(.35+.65*pow(.5+.5*sin(t*(.6+h(c+3.)*1.6)+h(c)*30.),2.));
  float P=16.,o=fract(t/P)*P;vec2 ini=vec2(.25+.5*h(vec2(floor(t/P),1.)),.05+.1*h(vec2(floor(t/P),2.)));vec2 dir=normalize(vec2(1.,.38));vec2 x=u-ini-dir*o*.55;float al=dot(x,dir),pe=abs(dot(x,vec2(-dir.y,dir.x)));add+=ceu*step(o,1.)*smoothstep(.0015,.0,pe)*smoothstep(-.12,0.,al)*step(al,0.)*.8*sin(o*3.14);}
 if(m==5){float ceu=1.-smoothstep(.30,.39,u.y);v+=ceu*vec2(.022*sin(t*.045),0.)+ceu*.02*(vec2(fb(u*vec2(3.,6.)+t*.05),fb(u*vec2(3.,6.)+8.-t*.04))-.5);
  float ag=smoothstep(.565,.58,u.y)*(1.-smoothstep(.60,.66,u.y))*(1.-smoothstep(.45,.75,u.x));v.x+=ag*.004*(n(vec2(u.x*20.,u.y*180.-t*1.4))-.5);
  float re=smoothstep(.72,.95,u.y);v.x+=re*.0045*sin(t*1.1+u.x*16.+u.y*8.)*(.4+n(vec2(u.x*5.-t*.4,1.)));}
 if(m==6){add+=vec3(.95)*(.75*flocos(w,9.,-.10*9.*.35)+.55*flocos(w+2.3,17.,-.5)+.4*flocos(w+5.1,30.,-.8));}
 vec3 c=texture2D(f,clamp(v,.001,.999)).rgb+add;gl_FragColor=vec4(c,1.);}`;

export function CenaViva({ cena, viva }: { cena: Cena; viva: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), vivaR = useRef(viva);
  vivaR.current = viva;
  useEffect(() => {
    const el = ref.current!, gl = el.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) return; // a foto parada continua atrás
    const S = (tipo: number, src: string) => { const s = gl.createShader(tipo)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram()!; gl.attachShader(pr, S(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, S(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = (x: string) => gl.getUniformLocation(pr, x), img = new Image();
    let raf = 0, ult = 0, t = 0, vivo = true, pronto = false;
    img.onload = () => {
      if (!vivo) return;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      gl.uniform1f(U('ia'), img.width / img.height); gl.uniform1i(U('m'), cena.modo); gl.uniform1f(U('fx'), cena.foco); pronto = true;
    };
    img.src = cena.foto!;
    const quadro = (x: number) => {
      raf = requestAnimationFrame(quadro);
      if (!pronto || x - ult < 32) return; // ~30 quadros por segundo poupa bateria
      const dt = Math.min(0.1, (x - ult) / 1000); ult = x; if (vivaR.current) t += dt; else if (t > 0 && el.dataset.ok) return;
      const d = Math.min(1.5, devicePixelRatio), W = Math.round(el.clientWidth * d), H = Math.round(el.clientHeight * d);
      if (el.width !== W || el.height !== H) { el.width = W; el.height = H; }
      gl.viewport(0, 0, W, H); gl.uniform2f(U('r'), W, H); gl.uniform1f(U('t'), t); gl.drawArrays(gl.TRIANGLES, 0, 3); el.dataset.ok = '1';
    };
    raf = requestAnimationFrame(quadro);
    return () => { vivo = false; cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [cena]);
  return <canvas key={cena.id} ref={ref} className="eg-z-cena" style={{ backgroundImage: `url(${cena.foto})`, backgroundPosition: `${cena.foco * 100}% 50%` }} aria-hidden="true" />;
}
