// Run with Node 22.18+ (native TypeScript stripping): node scripts/test-darts.mjs
import assert from "node:assert/strict";
import { createDartsBracket, dartsWinner } from "../lib/darts.ts";
const settings = { discipline: "singles", game: 501, out: "double", legsToWin: 3, semifinalLegsToWin: 4, finalLegsToWin: 5, boards: 4 };
for (let n = 2; n <= 256; n++) {
  const names = Array.from({length:n}, (_,i)=>`Player ${i+1}`);
  if ((n & (n - 1)) !== 0) { assert.throws(() => createDartsBracket(names, settings)); continue; }
  const matches = createDartsBracket(names, settings);
  assert.equal(matches.filter(m => m.round === 1).length, n / 2);
  assert.equal(matches.at(-1).round, Math.log2(n));
  assert.equal(matches.length,n-1);
  const seen = new Set(), references = new Map(), participants = [];
  for (const match of matches) {
    for (const entry of [match.home,match.away]) {
      if ("winnerOf" in entry) {
        assert.ok(seen.has(entry.winnerOf));
        references.set(entry.winnerOf,(references.get(entry.winnerOf) ?? 0)+1);
      } else participants.push(entry.name);
    }
    assert.equal(match.legsToWin, match.id===matches.length ? 5 : match.round===matches.at(-1).round-1 ? 4 : 3);
    seen.add(match.id);
  }
  assert.deepEqual(participants.sort(),names.sort());
  for (const match of matches.slice(0,-1)) assert.equal(references.get(match.id),1);
  assert.equal(references.has(matches.at(-1).id),false);
}
assert.equal(dartsWinner(3,2,3),"home");
assert.equal(dartsWinner(0,3,3),"away");
for (const pair of [[3,3],[2,1],[4,2],[-1,3],[2.5,3]]) assert.throws(()=>dartsWinner(...pair,3));
assert.throws(()=>createDartsBracket(["A"," a "],settings));
assert.throws(()=>createDartsBracket(["A"],settings));
console.log("Darts bracket and scores: OK");
