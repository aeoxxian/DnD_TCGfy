const heightByPanel: Record<string,number> = {inplay:13,hand:8,detail:4,ledger:5,piles:6,recovery:3};
type Layer = { source: Element; foot: HTMLElement; kind: string };

function svg<T extends keyof SVGElementTagNameMap>(tag: T, attrs: Record<string, string | number>) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
  return node;
}

export function paintPanelLighting(app: HTMLElement, layers: Layer[]) {
  const receiver = app.querySelector('.p36-cast');
  if (!receiver) return;
  const bounds = app.getBoundingClientRect();
  const scale = Math.min(1,innerWidth/1440,innerHeight/900);
  const boxes = layers.map(layer=>layer.source.getBoundingClientRect());
  const defs = svg('defs',{});
  const shadows: SVGRectElement[] = [];
  layers.forEach(({foot,kind},index) => {
    const box = boxes[index], type = foot.dataset.p35;
    if (!box.width || !box.height || !type) return;
    const baseRise = parseFloat(foot.style.top) - (box.top - bounds.top);
    const baseShift = parseFloat(foot.style.left) - (box.left - bounds.left);
    const lower = boxes.filter((other,i) => i!==index && other.width && other.height &&
      other.top >= box.bottom && Math.min(other.right,box.right)-Math.max(other.left,box.left)>box.width*.22);
    const gap = Math.min(...lower.map(other=>other.top-box.bottom));
    const target = heightByPanel[type] * scale;
    const rise = Math.max(1,Math.min(target,Number.isFinite(gap)?Math.max(1,gap-3*scale):baseRise+2*scale));
    const shift = Math.min(3.2*scale,rise*.25);
    foot.style.transform = `translate(${(shift-baseShift).toFixed(3)}px,${(rise-baseRise).toFixed(3)}px)`;
    const contact = `0 ${Math.max(1,Math.round(rise*.13))}px 2px rgba(8,4,2,.97)`;
    const cast = `${(rise*.24).toFixed(1)}px ${(rise*.52).toFixed(1)}px ${(2+rise*.43).toFixed(1)}px -2px rgba(8,4,2,${rise>=10?.86:.72})`;
    const far = rise>=10 ? `, ${(rise*.42).toFixed(1)}px ${(rise*.9).toFixed(1)}px ${(rise*.9+2).toFixed(1)}px -5px rgba(8,4,2,.46)` : '';
    foot.style.setProperty('box-shadow',`${contact},${cast}${far}`,'important');

    const result = foot.getBoundingClientRect(), castRise = Math.max(0,result.top-box.top);
    if (!castRise) return;
    const dx=castRise*1.04,dy=dx*.65,sigma=.8*scale+castRise*.18;
    const id = `p6-floor-cast-${index}`;
    const filter = svg('filter',{id,x:'-30%',y:'-30%',width:'160%',height:'160%','color-interpolation-filters':'sRGB'});
    filter.append(svg('feGaussianBlur',{stdDeviation:sigma}));
    defs.append(filter);
    shadows.push(svg('rect',{x:result.left-bounds.left+dx,y:result.top-bounds.top+dy,
      width:result.width,height:result.height,rx:Math.min(parseFloat(getComputedStyle(foot).borderTopLeftRadius)||8,Math.min(result.width,result.height)/2),
      fill:'#080402','fill-opacity':.73,filter:`url(#${id})`,'data-caster':kind}));
  });
  receiver.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
  receiver.replaceChildren(defs,...shadows);
}
