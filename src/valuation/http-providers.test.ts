import test from 'node:test';
import assert from 'node:assert/strict';
import {CanonicalHttpComparableProvider,CanonicalHttpEvidenceCaptureProvider} from './http-providers.js';
import {validateComparableEvidenceCapture} from './evidence-capture.js';

test('provider adapters reject insecure non-local production URLs',()=>{
  assert.throws(()=>new CanonicalHttpComparableProvider({name:'x',baseUrl:'http://example.com',token:'secret'}),/provider_url_invalid/);
  assert.throws(()=>new CanonicalHttpEvidenceCaptureProvider({name:'x',baseUrl:'http://example.com',token:'secret'}),/provider_url_invalid/);
});

test('provider adapters allow HTTPS and localhost development',()=>{
  assert.doesNotThrow(()=>new CanonicalHttpComparableProvider({name:'x',baseUrl:'https://provider.example.com',token:'secret'}));
  assert.doesNotThrow(()=>new CanonicalHttpEvidenceCaptureProvider({name:'x',baseUrl:'http://localhost:9000',token:'secret'}));
});

test('evidence capture requires immutable SHA-256 provenance',()=>{
  const valid=validateComparableEvidenceCapture({comparableId:'c1',sourceUrl:'https://dealer.example/car',capturedAt:new Date().toISOString(),contentType:'image/png',storageKey:'tenant/claim/c1.png',sha256:'a'.repeat(64),provider:'capture'});
  assert.equal(valid.comparableId,'c1');
  assert.throws(()=>validateComparableEvidenceCapture({...valid,sha256:'bad'}),/capture_sha256_invalid/);
});

test('provider adapters reject blank credentials after trimming',()=>{
  const opts={name:'x',baseUrl:'https://provider.example.com',token:' \t '};
  assert.throws(()=>new CanonicalHttpComparableProvider(opts),/provider_token_required/);
  assert.throws(()=>new CanonicalHttpEvidenceCaptureProvider(opts),/provider_token_required/);
});

test('provider adapters keep normalized runtime credentials in their requests',async(t)=>{
  const opts={name:'x',baseUrl:'https://provider.example.com',token:'  fixture-bearer  '};
  const comparable=new CanonicalHttpComparableProvider(opts);
  const capture=new CanonicalHttpEvidenceCaptureProvider(opts);
  const observed:string[]=[];
  t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,init?:RequestInit)=>{
    observed.push(new Headers(init?.headers).get('authorization')||'');
    const url=String(input);
    if(url.endsWith('/comparables/search'))return Response.json({comparables:[]});
    assert.ok(url.endsWith('/evidence/capture'));
    return Response.json({
      comparableId:'c1', sourceUrl:'https://dealer.example/car',
      capturedAt:'2026-01-01T00:00:00Z', contentType:'image/png',
      storageKey:'tenant/claim/c1.png', sha256:'a'.repeat(64)
    });
  });
  await comparable.search({subject:{year:2020},radiusMiles:25});
  await capture.capture({comparableId:'c1',sourceUrl:'https://dealer.example/car'});
  assert.deepEqual(observed,['Bearer fixture-bearer','Bearer fixture-bearer']);
});
