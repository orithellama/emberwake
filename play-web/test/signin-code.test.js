import assert from 'node:assert/strict'
import test from 'node:test'
import {emailCode} from '../public/signin-code.js'

test('email paste accepts a single complete code and preserves leading zeroes',()=>{
  assert.equal(emailCode('  000012  '),'000012')
  assert.equal(emailCode('０１２３\u202f４５６７'),'01234567')
  assert.equal(emailCode('Code: 01\u200b23–4567\nValid for 10 minutes.'),'01234567')
  assert.equal(emailCode('Your code is 0 1 2 3\n4 5 6 7\nhttps://example.org/?token=12345678'),'01234567')
})

test('email paste refuses unrelated numbers, competing codes, links and extra digits',()=>{
  for(const text of ['','12345','1234 56789','123456 or 234567','Expires in 10 minutes',
    '123 456 789 123','https://example.org/12345678','123x456']){
    assert.equal(emailCode(text),'')
  }
})
