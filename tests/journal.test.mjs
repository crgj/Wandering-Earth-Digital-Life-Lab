import test from 'node:test';
import assert from 'node:assert/strict';
import {discoveryPanel,entries} from '../site/exhibits.js';

class Node extends EventTarget{
  children=[];
  classList={add(){},toggle(){}};
  append(...items){this.children.push(...items)}
  prepend(...items){this.children.unshift(...items)}
  replaceChildren(){this.children=[]}
  setAttribute(key,value){this[key]=value}
  animate(){}
  scrollIntoView(){}
  showModal(){this.open=true}
}

test('左侧清单与弹窗都隐藏未发现信息，粒子抵达才可读，刷新清零',t=>{
  globalThis.window=new EventTarget();
  t.after(()=>{delete globalThis.window;delete globalThis.document});
  function mount(){
    const nodes=Object.fromEntries(['segments','discovery-note','output','ol','b','progress','p'].map(id=>[id,new Node()]));
    const dialog=new Node(),button=new Node();
    dialog.querySelector=button.querySelector=id=>nodes[id];
    globalThis.document={getElementById:id=>nodes[id],createElement:tag=>Object.assign(new Node(),{tag}),createTextNode:text=>({textContent:text})};
    const discover=discoveryPanel(button,dialog);
    return {discover,button,...nodes};
  }
  const {discover,button,segments,output,ol}=mount();
  button.onclick();
  assert.equal(output.textContent,'00 / 07');
  for(const row of segments.children){
    assert.ok(row.disabled&&!row.title);
    assert.equal(row.textContent,'？？？？');
  }
  assert.ok(ol.children.every(row=>row.children.length===2&&row.children[1].textContent==='？？？？'));
  const flight=discover('staff',false);
  assert.equal(output.textContent,'00 / 07');
  flight.arrive();flight.arrive();
  assert.equal(output.textContent,'01 / 07');
  const staff=entries.findIndex(e=>e.id==='staff');
  const row=segments.children[staff];
  assert.equal(row.disabled,false);
  row.onclick();
  const notes=ol.children[staff].children[2];
  assert.ok(notes.open);
  assert.match(notes.children.find(c=>c.tag==='h4').textContent,/1847.*亥姆霍兹/);
  const math=notes.children.find(c=>c.tag==='figure')?.children[0];
  assert.equal(math?.tag,'img');
  assert.equal(math.src,'assets/equations/staff.svg');
  assert.ok(math.alt.includes('动能'));
  segments.dispatchEvent(Object.assign(new Event('pointerenter'),{pointerType:'mouse'}));
  assert.equal(discover.labelsVisible,true);
  segments.dispatchEvent(new Event('pointerleave'));
  assert.equal(discover.labelsVisible,false);
  assert.equal(mount().output.textContent,'00 / 07');
});
