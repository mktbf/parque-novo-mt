// Bloco didático do Lago 2D (Wake Park). Usado na página oficial e no link de teste.
// Imagem ilustrativa provisória (gerada por IA): troca pela foto quando a captação do Lago 2D chegar (/wake/visual/lago-2d.jpg).
export const LAGO2D_CSS = `
.l2{display:grid;gap:0;background:#fff;border:1px solid #D6DBE1;border-radius:4px;overflow:hidden;color:#0D2B4D;text-align:left}
.l2-fig{position:relative;margin:0;aspect-ratio:1.69;background:#CDE9F7}
.l2-fig img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.l2-fig b{position:absolute;transform:translate(-50%,-50%);width:clamp(28px,3.4vw,42px);aspect-ratio:1;border-radius:50%;background:#58B947;border:3px solid #fff;color:#0D2B4D;display:grid;place-items:center;font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600;font-size:clamp(17px,2vw,24px);line-height:1;box-shadow:0 3px 10px rgba(13,43,77,.25)}
.l2-fig figcaption{position:absolute;right:10px;bottom:8px;background:rgba(13,43,77,.72);color:#fff;font-size:12px;line-height:1;padding:5px 8px;border-radius:3px}
.l2-tx{padding:24px 22px 26px;display:flex;flex-direction:column;gap:16px}
.l2-tx h3,.l2-tx p,.l2-tx ol{margin:0;padding:0}
.l2-tx h3{font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600;font-size:clamp(36px,4vw,46px);line-height:1;text-transform:uppercase;color:#0D2B4D}
.l2-tx .l2-lead{font-size:18px;line-height:1.45;color:#33475E}
.l2-tx ol{list-style:none;display:grid;gap:12px}
.l2-tx li{display:grid;grid-template-columns:32px 1fr;gap:12px;align-items:start;font-size:16px;line-height:1.4;color:#33475E}
.l2-tx li b{width:32px;height:32px;border-radius:50%;background:#58B947;color:#0D2B4D;display:grid;place-items:center;font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600;font-size:20px}
.l2-tx li strong{color:#0D2B4D}
.l2-val{display:grid;grid-template-columns:auto 1fr;gap:10px 22px;border-top:1px solid #D6DBE1;padding-top:16px}
.l2-val div+div{border-left:1px solid #D6DBE1;padding-left:22px}
.l2-val strong{display:block;font-family:'Barlow Condensed','Arial Narrow',sans-serif;font-weight:600;font-size:44px;line-height:1;color:#0D2B4D;white-space:nowrap}
.l2-val span{display:block;font-size:15px;line-height:1.3;color:#33475E;margin-top:3px}
.l2-val small{grid-column:1/-1;font-size:15px;line-height:1.4;color:#33475E}
.l2-val small b{color:#0D2B4D}
.l2-pe{margin:0;padding:14px 22px 20px;border-top:1px solid #D6DBE1;display:grid;gap:6px;font-size:15px;line-height:1.4;color:#33475E}
.l2-pe b{color:#0D2B4D}
@media (min-width:860px){.l2{grid-template-columns:minmax(0,1.68fr) minmax(330px,1fr)}.l2-fig{height:100%;width:100%;min-height:100%}.l2-fig img{object-position:0 50%}.l2-tx{padding:20px 28px;gap:11px;justify-content:center}.l2-tx h3{font-size:40px}.l2-tx .l2-lead{font-size:17px;line-height:1.35}.l2-tx ol{gap:8px}.l2-tx li{font-size:15.5px;line-height:1.3;align-items:center}.l2-val{padding-top:11px}.l2-val{gap:8px 20px}.l2-val strong{font-size:42px}.l2-val small{font-size:14.5px}.l2-val small{line-height:1.3}.l2-pe{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px 30px;padding:12px 28px;font-size:14.5px}}
`;

// valor: texto pronto (ex.: "R$ 90"). Sem valor, sai só o tempo e as regras.
// 20 minutos na água por pessoa. A instrução é antes e não entra nesse tempo.
const TEMPO = '20 min';
const IDADE = 'A partir de 8 anos. Menor de 18 anda com o responsável presente.';
export function lago2D({ valor = '', sessao = '', obs = '' } = {}) {
  return `<section class="l2" aria-label="Como funciona o Lago 2D">
    <figure class="l2-fig"><img src="/wake/visual/lago-2d.jpg" width="1500" height="888" alt="Imagem ilustrativa do Lago 2D: duas torres, uma em cada ponta, com um cabo no alto entre elas. O cabo puxa uma pessoa na prancha. Outras duas esperam a vez no deck.">
      <b style="left:9.2%;top:25%" aria-hidden="true">1</b><b style="left:40%;top:18%" aria-hidden="true">2</b><b style="left:4.6%;top:47%" aria-hidden="true">3</b><figcaption>Imagem ilustrativa</figcaption></figure>
    <div class="l2-tx">
      <h3>Lago 2D</h3>
      <p class="l2-lead">O cabo te puxa de uma ponta à outra do lago e te traz de volta. É por aqui que se começa.</p>
      <ol>
        <li><b>1</b><span><strong>Duas torres,</strong> uma em cada ponta.</span></li>
        <li><b>2</b><span><strong>Um cabo no alto</strong> puxa você em linha reta, vai e volta.</span></li>
        <li><b>3</b><span><strong>Um por vez na água.</strong> Na sua vez, o cabo é só seu.</span></li>
      </ol>
      <div class="l2-val">${valor ? `<div><strong>${valor}</strong><span>por pessoa</span></div>` : ''}<div><strong>${TEMPO}</strong><span>na água, só você</span></div><small><b>A instrução é antes e não conta no seu tempo.</b> Os 20 minutos são todos andando.</small></div>
    </div>
    <p class="l2-pe">${sessao ? `<span>${sessao}</span>` : ''}<span>${IDADE}</span>${obs ? `<span><b>Obs.:</b> ${obs}</span>` : ''}</p>
  </section>`;
}
