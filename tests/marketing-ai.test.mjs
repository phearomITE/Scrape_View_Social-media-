import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMarketingInput, generateMarketingAnalysis } from '../src/marketing-ai.js';

test('AI input calculates totals and keeps missing metrics separate from genuine zero', () => {
  const input=normalizeMarketingInput({ videos:[{views:0},{source:'competitor',views:120},{views:null}] });
  assert.deepEqual(input.totals,{videos:3,measuredVideos:2,ownViews:0,competitorViews:120});
  assert.equal(normalizeMarketingInput({videos:[]}),null);
  assert.equal(normalizeMarketingInput({videos:Array.from({length:81},()=>({}))}),null);
});
test('Gemini report uses server-side header and ignores thought parts', async () => {
  const result=await generateMarketingAnalysis({GEMINI_API_KEY:'test-only-key'}, {week:'2026-52',videos:[{name:'Page',views:42}]}, 'test-report', async (url, options)=>{
    assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'));
    assert.equal(options.headers['x-goog-api-key'],'test-only-key');
    const body=JSON.parse(options.body);
    assert.equal(JSON.parse(body.contents[0].parts[0].text).totals.ownViews,42);
    assert.ok(body.systemInstruction.parts[0].text.includes('You have not watched any videos'));
    return Response.json({candidates:[{content:{parts:[{thought:true,text:'private'},{text:'Khmer marketing report'}]}}]});
  });
  assert.equal(result.status,200);
  assert.equal(result.summary,'Khmer marketing report');
  assert.equal((await generateMarketingAnalysis({GEMINI_API_KEY:'test-only-key'},{videos:[{views:1}]},'test-report')).status,429);
});
test('missing Gemini key and provider failure produce clear errors without exposing secrets', async () => {
  assert.equal((await generateMarketingAnalysis({}, {videos:[{}]}, 'no-key')).status,503);
  const result=await generateMarketingAnalysis({GEMINI_API_KEY:'test-only-key'}, {videos:[{views:1}]}, 'bad-provider', async()=>Response.json({error:'sensitive provider message'}, {status:403}));
  assert.equal(result.status,502);
  assert.ok(!JSON.stringify(result).includes('sensitive provider message'));
  assert.ok(!JSON.stringify(result).includes('test-only-key'));
});
