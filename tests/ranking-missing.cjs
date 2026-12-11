const assert = require('assert');
const fs = require('fs');
const path = require('path');
const page = fs.readFileSync(path.join(__dirname, '..', 'app', 'page.tsx'), 'utf8');
// The ranking reads who did not send each started round from the database (same rule that charges 3 € in the pot).
assert.match(page, /supabase\.from\("quini_round_missing"\)\.select\("user_id,round"\)/);
// Pot per round: «No enviado» plus the 3 € it costs.
assert.match(page, /pot_euros:roundPot\(rankingRound,row\.user_id\)\+\(missing\?3:0\)/);
// Hits per round: «No enviado» instead of 0, listed after the players who sent it.
assert.match(page, /missing:missedRound\(rankingRound,row\.user_id\)/);
assert.match(page, /sort\(\(a,b\)=>Number\(a\.missing\)-Number\(b\.missing\)\|\|b\.hits-a\.hits/);
assert.match(page, /\{row\.missing&&<small className="rankingMissingTag">No enviado<\/small>\}\{!\(row\.missing&&view==="hits"\)&&<AnimatedNumber/);
console.log('Passed ranking missing: «No enviado» with 3 € in the round pot and «No enviado» in the round hits table.');
