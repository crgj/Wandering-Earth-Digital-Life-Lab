// Run with node tools/check-languages.mjs after installing Playwright Chromium.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {server} from '../server.mjs';

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/';
  for(const [locale,lang] of [['en-US','en'],['zh-TW','zh-CN'],['fr-FR','en']]){
    const page=await browser.newPage({locale});
    await page.goto(url+'?reader');
    await page.locator('#reader').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'),lang,locale);
    assert.equal(await page.locator('#reader h1').innerText(),lang==='en'?'Life Archives':'生命档案');
    if(locale==='en-US'){
      const records=page.locator('#records');
      assert.equal(await records.locator('details').count(),42);
      assert.match(await records.innerText(),/Liu Peiqiang/);
      assert.doesNotMatch(await page.locator('#reader').textContent(),/\p{Script=Han}{3}/u);
      await records.locator('summary').nth(1).click();
      await page.getByRole('button',{name:'Switch to Chinese'}).click({timeout:2500});
      assert.equal(await records.locator('details[open]').count(),2);
      assert.match(await records.innerText(),/刘培强/);
      await page.reload();
      await page.locator('#reader').waitFor();
      assert.equal(await page.locator('#reader h1').innerText(),'生命档案');
      await page.getByRole('button',{name:'切换至英文'}).click();
      assert.equal(await page.locator('#reader h1').innerText(),'Life Archives');
    }
    await page.close();
  }
  for(const [width,height,locale] of [[1366,768,'en-US'],[375,812,'zh-CN']]){
    const page=await browser.newPage({viewport:{width,height},locale,reducedMotion:'reduce',hasTouch:width<500});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url);
    await page.locator('#lab:not([inert])').waitFor({timeout:70000});
    const toggle=page.locator('#lab .language');
    if(locale==='zh-CN'){
      assert.match(await page.locator('#people').innerText(),/刘培强/);
      await toggle.click();
    }
    assert.equal(await page.locator('#people .person').count(),6);
    assert.ok(await page.locator('#people .person-name').evaluateAll(names=>
      names.every(name=>name.scrollWidth<=name.clientWidth+1)
    ),'English names fit at '+width);
    assert.ok(await page.locator('#lab .language').isVisible());
    assert.match(await page.locator('#people').innerText(),/Liu Peiqiang/i);
    assert.match(await page.locator('#timer').innerText(),/ d |release day/i);
    await page.locator('#about').click();
    assert.equal(await page.locator('#institute').getByText('Bricelab').count(),1);
    assert.doesNotMatch(await page.locator('#institute').innerText(),/\p{Script=Han}/u);
    await page.locator('#institute [data-close]').click();
    await page.locator('#broadcast').click();
    await page.locator('#news .channels button').nth(1).click();
    assert.equal(await page.locator('#news article').count(),12);
    assert.doesNotMatch(await page.locator('#news').innerText(),/\p{Script=Han}/u);
    await page.locator('#news [data-close]').click();
    await page.locator('#discover').click();
    assert.doesNotMatch(await page.locator('#journal').innerText(),/\p{Script=Han}/u);
    await page.locator('#journal [data-close]').click();
    await page.locator('#people button').first().click();
    await page.waitForFunction(()=>document.getElementById('file-name').textContent.includes('Liu Peiqiang'),null,{timeout:65000});
    await toggle.click();
    assert.match(await page.locator('#file-name').textContent(),/刘培强/);
    assert.equal(await page.locator('#people button').first().getAttribute('aria-pressed'),'true');
    await toggle.click();
    assert.match(await page.locator('#file-name').textContent(),/Liu Peiqiang/);
    await page.locator('#release').click();
    await toggle.click();
    assert.equal(await page.locator('#release').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#timer').innerText(),/ 天 |上映日/);
    assert.equal(await page.locator('#about').innerText(),'研究所');
    assert.ok(await page.locator('#lab .language').isVisible());
    assert.ok(await page.locator('#fps').isVisible(),'FPS indicator at '+width);
    if(locale==='zh-CN')await toggle.click();
    const manual=locale==='zh-CN'?'en':'zh-CN';
    await page.reload();
    await page.locator('#lab:not([inert])').waitFor({timeout:70000});
    assert.equal(await page.locator('html').getAttribute('lang'),manual);
    assert.equal(await page.locator('#about').innerText(),manual==='en'?'Institute':'研究所');
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Language checks passed');
}finally{
  server.close();
  await browser.close();
}
