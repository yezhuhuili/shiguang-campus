import test from 'node:test'
import assert from 'node:assert/strict'
import {shift,weekday,streak,deck,isBetter} from '../src/utils.js'
test('跨年和闰日',()=>{
  assert.equal(shift('2025-01-01',-1),'2024-12-31')
  assert.equal(shift('2024-02-28',1),'2024-02-29')
  assert.equal(weekday('2024-01-01'),0)
})
test('连续打卡允许今天尚未打卡，漏签则重算',()=>{
  const dates=['2023-12-31','2024-01-01','2024-01-01']
  assert.equal(streak(dates,'2024-01-02'),2)
  assert.equal(streak(dates,'2024-01-03'),0)
})
test('两种牌组均成对',()=>{
  for(const n of [6,8]){
    const a=deck(n)
    assert.equal(a.length,n*2)
    for(let i=0;i<n;i++)assert.equal(a.filter(x=>x===i).length,2)
  }
})
test('先比较步数，再比较时间',()=>{
  assert.ok(isBetter({moves:8,seconds:9},{moves:8,seconds:12}))
  assert.ok(!isBetter({moves:9,seconds:9},{moves:8,seconds:12}))
})
