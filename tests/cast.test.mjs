import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {archives} from '../site/archives.js';
import * as T from 'three';
import {viewControls} from '../site/controls.js';
import {centerY,portraitY,portraitSize,jetY,basinY} from '../site/dimensions.js';
import * as poses from '../site/portrait.js';

test('六个来源各有档案，区分两位韩朵朵和冒名者，胸牌人物为刘培强',()=>{
  const ids=['navigator-badge','han-duoduo','han-duoduo-adult','jia-de','han-ziang','zhou-zhezhi'];
  const roles=new Map(archives.map(item=>[item.id,item]));
  assert.equal(roles.size,ids.length);
  for(const id of ids){
    const role=roles.get(id+'-360-4x');
    assert.ok(role,id);
    assert.ok(role.intro.length>28&&role.story.length>=65);
    assert.equal(role.thumb,'assets/thumbs/'+role.id+'.webp');
    assert.match(readFileSync('site/'+role.thumb).subarray(0,12).toString('ascii'),/^RIFF....WEBP/s);
  }
  assert.equal(roles.get('navigator-badge-360-4x').name,'刘培强');
  assert.equal(roles.get('jia-de-360-4x').name,'袭击者');
  assert.match(roles.get('han-duoduo-360-4x').role,/初中生/);
  assert.match(roles.get('han-duoduo-adult-360-4x').intro,/母亲/);
});

test('移动和桌面初始镜头都正对自动标定的脸，头顶朝上，模型适配投影高度',()=>{
  const origin=new T.Vector3(0,portraitY,0);
  for(const [clientWidth,clientHeight] of [[390,844],[1280,720],[844,390]]){
    const camera=new T.PerspectiveCamera(39,1,.08,122);
    const screen=Object.assign(new EventTarget(),{clientWidth,clientHeight});
    const controls=viewControls(screen,camera,new T.Vector3(0,centerY,0));
    for(const [i,{view}] of archives.entries()){
      controls.reset();
      controls.update(6,i,1,false,false,20);
      const frame=poses.portraitFrame(view,controls.homeEye(i),origin);
      const forward=new T.Vector3(...view.back).applyMatrix3(frame).normalize();
      assert.ok(forward.dot(camera.position.clone().sub(origin).normalize())>.99999);
      const up=new T.Vector3(...view.up).applyMatrix3(frame).normalize();
      assert.ok(up.dot(new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1))>.995);
      assert.ok(Math.abs(frame.determinant()-1)<1e-5);
      const {faceConfidence,eyeRoll,headTop,baseY,noseOffset}=view.check;
      assert.ok(faceConfidence>.75&&Math.abs(eyeRoll)<5&&Math.abs(noseOffset)<.22);
      assert.ok(portraitY+headTop*portraitSize<jetY-.35);
      assert.ok(portraitY+baseY*portraitSize>basinY+.35);
      controls.toggleOverview();
      controls.update(6,i,1,false,false,20);
      assert.ok(poses.portraitFrame(view,controls.homeEye(i),origin).equals(frame));
    }
  }
});

test('索引按电影分组，三字姓名和五字身份，缩略图和片号一一对应',async()=>{
  const {personButton}=await import('../site/menu.js');
  const doc={createElement:tag=>({
    tag,attrs:{},children:[],style:{setProperty(){}},
    append(...nodes){this.children.push(...nodes)},
    setAttribute(key,value){this.attrs[key]=value}
  })};
  const rows=[
    ['navigator-badge','刘培强','驻站航天员','Ⅰ'],
    ['han-ziang','韩子昂','运载车司机','Ⅰ'],
    ['han-duoduo','韩朵朵','地下城学生','Ⅰ'],
    ['han-duoduo-adult','韩朵朵','预备航天员','Ⅱ'],
    ['zhou-zhezhi','周喆直','中方外交官','Ⅱ'],
    ['jia-de','袭击者','冒名潜入者','Ⅱ']
  ];
  const labels=new Set();
  let chosen=-1;
  for(const [index,role] of archives.entries()){
    const button=personButton(role,index,i=>{chosen=i},doc);
    const [name,img,identity,edition]=button.children;
    const [id,expectedName,expectedIdentity,film]=rows[index];
    assert.equal(role.id,id+'-360-4x');
    assert.equal(name.textContent,expectedName);
    assert.equal(name.textContent,role.name);
    assert.equal(identity?.textContent,expectedIdentity);
    assert.equal(name.textContent.length,3);
    assert.equal(identity.textContent.length,5);
    assert.equal(edition?.textContent,film);
    assert.equal(role.label,expectedName+' · '+expectedIdentity);
    assert.ok(button.attrs['aria-label'].includes(role.label));
    assert.equal(img.tag,'img');
    assert.equal(img.src,role.thumb);
    assert.equal(img.alt,'');
    labels.add(button.attrs['aria-label']);
    button.onclick();
    assert.equal(chosen,index);
  }
  assert.equal(labels.size,archives.length);
});
