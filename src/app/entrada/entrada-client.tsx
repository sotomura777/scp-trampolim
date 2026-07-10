"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

// Dimensões do trampolim. field = tudo; sframe = field − 30px de moldura por lado.
// Campo mais largo (paisagem) do que o handoff original (720×600).
const FIELD_W = 960;
const FIELD_H = 600;
const SF_W = FIELD_W - 60; // sframe (inset 30)
const SF_H = FIELD_H - 60;

// Geometria das molas (porta do buildSprings do handoff, agora parametrizada).
// lona inset 56; molas 58x9, espaçamento 20, folga de canto 74.
type Spring = { side: "t" | "b" | "l" | "r"; x: number; y: number; w: number; h: number };

function buildSprings(S: number, H: number): Spring[] {
  const inset = 56,
    len = 58,
    th = 9,
    sp = 20,
    corner = 74;
  const out: Spring[] = [];
  const line = (a: number, b: number) => {
    const n = Math.max(2, Math.round((b - a) / sp) + 1);
    const r: number[] = [];
    for (let i = 0; i < n; i++) r.push(a + ((b - a) * i) / (n - 1));
    return r;
  };
  for (const x of line(inset + corner, S - inset - corner)) {
    out.push({ side: "t", x: +(x - th / 2).toFixed(1), y: 0, w: th, h: len });
    out.push({ side: "b", x: +(x - th / 2).toFixed(1), y: H - len, w: th, h: len });
  }
  for (const y of line(inset + corner, H - inset - corner)) {
    out.push({ side: "l", x: 0, y: +(y - th / 2).toFixed(1), w: len, h: th });
    out.push({ side: "r", x: S - len, y: +(y - th / 2).toFixed(1), w: len, h: th });
  }
  return out;
}

// 12 camadas de profundidade Z (−16px a +16px) para dar grossura 3D ao símbolo.
const LAYERS = Array.from({ length: 12 }, (_, i) =>
  (-16 + (i * 32) / 11).toFixed(1) + "px",
);

export function EntradaClient() {
  const router = useRouter();
  const [launch, setLaunch] = useState(false);
  const springs = useMemo(() => buildSprings(SF_W, SF_H), []);

  useEffect(() => {
    router.prefetch("/inicio");
  }, [router]);

  const enter = useCallback(() => {
    setLaunch((prev) => {
      if (prev) return prev;
      window.setTimeout(() => router.push("/inicio"), 740);
      return true;
    });
  }, [router]);

  const onKey = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        enter();
      }
    },
    [enter],
  );

  return (
    <div
      className="stage"
      data-launch={launch ? "true" : "false"}
      onClick={enter}
      onKeyDown={onKey}
      role="button"
      tabIndex={0}
      aria-label="Entrar na app"
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="hoopbar" />
      <div className="title">
        <div className="t">
          SCP <span className="n">TRAMPOLIM</span>
        </div>
        <div className="s">GESTÃO DE TREINO · ÉPOCA 25/26</div>
      </div>

      <div className="field">
        <div className="frame" />
        <div className="sframe">
          <div className="springs">
            {springs.map((s, i) => (
              <div
                key={i}
                className={`spring ${s.side}`}
                style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
              >
                <div className="coil" />
              </div>
            ))}
          </div>
          <div className="bed">
            <div className="ml a" />
            <div className="ml b" />
            <div className="mv a" />
            <div className="mv b" />
          </div>
          <div className="dip" />
          <div className="warp" />
          <div className="rim" />
          <div className="glow" />
        </div>
        <div className="jumpwrap">
          <div className="jump">
            {LAYERS.map((z, i) => (
              <div key={i} className="jlayer" style={{ transform: `translateZ(${z})` }}>
                {/* símbolo do clube (asset fornecido) — camadas de fundo, escurecidas */}
                <img src="/scp-monogram.svg" alt="" />
              </div>
            ))}
            <div className="jface">
              <img src="/scp-monogram-neon.svg" alt="" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
.stage{--neon:#2BFF8E;position:relative;width:100%;min-height:100vh;overflow:hidden;display:flex;align-items:center;justify-content:center;font-family:var(--font-sans),system-ui,sans-serif;color:#EAF7EF;background:radial-gradient(120% 90% at 50% 42%,#0b2a1b 0%,#08170f 52%,#030a06 100%);cursor:pointer;outline:none;}
.hoopbar{position:absolute;top:0;left:0;right:0;height:6px;z-index:9;background:repeating-linear-gradient(90deg,var(--neon) 0 15px,transparent 15px 22px);opacity:.55;}
.title{position:absolute;top:0;left:0;right:0;z-index:8;text-align:center;pointer-events:none;padding:28px 0 52px;background:linear-gradient(180deg,#020a06 0%,rgba(3,11,7,.9) 46%,rgba(3,11,7,.55) 74%,transparent 100%);}
.title .t{font-family:var(--font-display),sans-serif;font-size:40px;letter-spacing:6px;font-weight:400;text-shadow:0 2px 10px #020a06,0 0 22px rgba(0,0,0,.9);}
.title .t .n{color:var(--neon);text-shadow:0 2px 10px #020a06,0 0 16px color-mix(in srgb,var(--neon) 55%,transparent);}
.title .s{font-family:var(--font-mono),monospace;font-size:11px;letter-spacing:5px;color:#a6d8bf;margin-top:10px;text-shadow:0 1px 6px #020a06;}
.field{position:relative;width:960px;height:600px;z-index:2;transform:scale(var(--field-scale,1));}
.frame{position:absolute;inset:0;border-radius:52px;background:linear-gradient(155deg,#16261f,#0a1410 60%,#0c1813);box-shadow:0 50px 110px rgba(0,0,0,.62),0 0 0 1px rgba(43,255,142,.12),inset 0 1px 0 rgba(255,255,255,.05),inset 0 0 60px rgba(0,0,0,.5);}
.frame:after{content:"";position:absolute;inset:14px;border-radius:40px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.04);}
.sframe{position:absolute;inset:30px;border-radius:38px;background:radial-gradient(120% 120% at 50% 40%,#0a1712,#05100b);overflow:hidden;}
.springs{position:absolute;inset:0;pointer-events:none;z-index:1;}
.spring{position:absolute;}
.coil{width:100%;height:100%;border-radius:5px;box-shadow:0 1px 3px rgba(0,0,0,.7),0 0 5px rgba(190,205,215,.28);}
.t .coil,.b .coil{background:linear-gradient(90deg,rgba(0,0,0,.55) 0%,rgba(255,255,255,.7) 44%,rgba(150,160,170,.2) 60%,rgba(0,0,0,.55) 100%),repeating-linear-gradient(0deg,#ffffff 0 1px,#d2dae2 2px,#98a3ae 3px,#4e5862 3.6px,#98a3ae 4.2px,#d2dae2 5px,#ffffff 6px);}
.l .coil,.r .coil{background:linear-gradient(0deg,rgba(0,0,0,.55) 0%,rgba(255,255,255,.7) 44%,rgba(150,160,170,.2) 60%,rgba(0,0,0,.55) 100%),repeating-linear-gradient(90deg,#ffffff 0 1px,#d2dae2 2px,#98a3ae 3px,#4e5862 3.6px,#98a3ae 4.2px,#d2dae2 5px,#ffffff 6px);}
.t .coil{transform-origin:top center;animation:stretchV 1.5s cubic-bezier(.7,0,.3,1) infinite;}
.b .coil{transform-origin:bottom center;animation:stretchV 1.5s cubic-bezier(.7,0,.3,1) infinite;}
.l .coil{transform-origin:left center;animation:stretchH 1.5s cubic-bezier(.7,0,.3,1) infinite;}
.r .coil{transform-origin:right center;animation:stretchH 1.5s cubic-bezier(.7,0,.3,1) infinite;}
@keyframes stretchV{0%,7%,100%{transform:scaleY(1.6);}18%,82%{transform:scaleY(.9);}}
@keyframes stretchH{0%,7%,100%{transform:scaleX(1.6);}18%,82%{transform:scaleX(.9);}}
.bed{position:absolute;inset:56px;border-radius:12px;z-index:2;overflow:hidden;background-color:#e7eae4;background-image:repeating-linear-gradient(0deg,rgba(70,92,82,.42) 0 1px,transparent 1px 5px),repeating-linear-gradient(90deg,rgba(70,92,82,.42) 0 1px,transparent 1px 5px),repeating-linear-gradient(0deg,rgba(255,255,255,.5) 0 1px,transparent 1px 5px);background-position:0 0,0 0,1px 1px;box-shadow:inset 0 0 60px rgba(30,50,40,.22),inset 0 0 0 2px rgba(255,255,255,.1);transform-origin:center;animation:bedsink 1.5s cubic-bezier(.7,0,.3,1) infinite;}
.ml{position:absolute;left:5%;right:5%;height:3px;z-index:3;background:repeating-linear-gradient(90deg,#d8402c 0 9px,transparent 9px 14px);opacity:.85;}
.ml.a{top:18%;}.ml.b{bottom:18%;}
.mv{position:absolute;top:18%;bottom:18%;width:3px;z-index:3;background:repeating-linear-gradient(0deg,#d8402c 0 9px,transparent 9px 14px);opacity:.85;}
.mv.a{left:24%;}.mv.b{right:24%;}
.dip{position:absolute;left:50%;top:50%;width:440px;height:440px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(6,16,11,.82) 0%,rgba(6,16,11,.5) 22%,rgba(6,16,11,.26) 42%,rgba(6,16,11,.1) 64%,transparent 82%);animation:dip 1.5s cubic-bezier(.7,0,.3,1) infinite;pointer-events:none;mix-blend-mode:multiply;z-index:4;}
.warp{position:absolute;left:50%;top:50%;width:420px;height:420px;transform:translate(-50%,-50%) scale(1.35);border-radius:50%;background:repeating-radial-gradient(circle at center,rgba(70,90,100,.34) 0 1px,transparent 1px 12px);-webkit-mask:radial-gradient(closest-side,#000 0%,#000 30%,transparent 74%);mask:radial-gradient(closest-side,#000 0%,#000 30%,transparent 74%);animation:warp 1.5s cubic-bezier(.7,0,.3,1) infinite;pointer-events:none;opacity:0;z-index:4;}
.rim{position:absolute;left:50%;top:50%;width:300px;height:300px;transform:translate(-50%,-50%) scale(1.2);border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.16),inset 0 0 34px rgba(0,0,0,.14);animation:rim 1.5s cubic-bezier(.7,0,.3,1) infinite;pointer-events:none;opacity:0;z-index:4;}
.glow{position:absolute;left:50%;top:50%;width:440px;height:440px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--neon) 40%,transparent),transparent 68%);animation:gpool 1.5s ease-in-out infinite;pointer-events:none;filter:blur(8px);z-index:5;}
.jumpwrap{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;pointer-events:none;}
.jump{position:relative;width:220px;height:316px;transform-style:preserve-3d;transform-origin:center;animation:jbounce 1.5s ease-in-out infinite;will-change:transform;}
.jlayer{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;}
.jlayer img{height:100%;width:auto;filter:brightness(.42) saturate(1.4);}
.jface{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;}
.jface img{height:100%;width:auto;}
@keyframes jbounce{0%,100%{transform:scale(.64);filter:drop-shadow(0 0 3px var(--neon)) drop-shadow(0 0 8px color-mix(in srgb,var(--neon) 45%,transparent));}7%{transform:scale(.64);}16%{transform:scale(1.26);}46%,56%{transform:scale(1.5);filter:drop-shadow(0 0 6px var(--neon)) drop-shadow(0 0 18px color-mix(in srgb,var(--neon) 55%,transparent));}94%{transform:scale(.7);}}
@keyframes bedsink{0%,100%{transform:scale(.93);}7%{transform:scale(.93);}18%,82%{transform:scale(1);}}
@keyframes dip{0%,7%,100%{opacity:1;transform:translate(-50%,-50%) scale(1);}20%,80%{opacity:0;transform:translate(-50%,-50%) scale(.4);}}
@keyframes warp{0%,7%,100%{opacity:.95;transform:translate(-50%,-50%) scale(.6);}20%,80%{opacity:0;transform:translate(-50%,-50%) scale(1.4);}}
@keyframes rim{0%,7%,100%{opacity:.6;transform:translate(-50%,-50%) scale(.68);}20%,80%{opacity:0;transform:translate(-50%,-50%) scale(1.25);}}
@keyframes gpool{0%,100%{opacity:.4;transform:translate(-50%,-50%) scale(.6);}50%{opacity:.95;transform:translate(-50%,-50%) scale(1);}}
.stage[data-launch="true"] .jump{animation:mega .72s cubic-bezier(.5,0,.75,1) forwards;}
.stage[data-launch="true"] .dip,.stage[data-launch="true"] .glow,.stage[data-launch="true"] .bed,.stage[data-launch="true"] .coil,.stage[data-launch="true"] .warp,.stage[data-launch="true"] .rim{animation-play-state:paused;}
@keyframes mega{0%{transform:scale(.72);}22%{transform:scale(.6);}100%{transform:scale(4.4);opacity:0;filter:drop-shadow(0 0 40px var(--neon)) drop-shadow(0 0 140px var(--neon));}}
@media (max-width:1020px){.stage{--field-scale:.82;}}
@media (max-width:820px){.stage{--field-scale:.6;}}
@media (max-width:560px){.stage{--field-scale:.4;}}
@media (max-height:700px){.stage{--field-scale:.72;}}
@media (prefers-reduced-motion:reduce){
  .jump,.bed,.coil,.dip,.warp,.rim,.glow{animation:none!important;}
  .jump{transform:scale(1)!important;}
  .bed{transform:scale(1)!important;}
  .coil{transform:none!important;}
  .dip,.warp,.rim,.glow{opacity:0!important;}
}
`;
