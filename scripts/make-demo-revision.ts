// Builds edition "chi2026-demo": chi2026 rev 1, then a hand-made rev 2 with known changes,
// running the data job after each so public/data/chi2026-demo/ has a real changes-2.json.
// Used to demonstrate change alerts (PRD prototype scope). Usage: tsx scripts/make-demo-revision.ts

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEdition, type Feed } from './lib/feed.ts';

const SRC = 'data/raw', ED = 'chi2026-demo', DIR = join(SRC, ED);
const { feed } = loadEdition(SRC, 'chi2026');
const run = () => execFileSync(process.execPath, ['--import', 'tsx', 'scripts/build.ts', ED], { stdio: 'inherit' });
const version = (n: number) => JSON.stringify({ edition: ED, revision: n, message: n === 1 ? 'copy of chi2026 rev 1' : 'hand-made demo changes' });

rmSync(DIR, { recursive: true, force: true });
rmSync(join('public/data', ED), { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
writeFileSync(join(DIR, 'rev-1.json'), readFileSync(join(SRC, 'chi2026', 'rev-1.json')));
writeFileSync(join(DIR, 'version.json'), version(1));
run();

const rev2: Feed = structuredClone(feed);
const paper = rev2.sessions.filter((s) => /^Blind and Low-Vision|^Data Visualization Designs|^Virtual Reality$|^Social VR$/.test(s.name ?? ''));
const [moveRoom, moveTime, cancel, remove] = paper;
const otherRoom = rev2.rooms!.find((r) => r.id !== moveRoom.roomId && r.capacity)!.id;
moveRoom.roomId = otherRoom;                                                     // room change
const laterSlot = rev2.timeSlots!.filter((t) => t.type === 'SESSION' && t.startDate! > rev2.timeSlots!.find((x) => x.id === moveTime.timeSlotId)!.startDate!)[0];
moveTime.timeSlotId = laterSlot.id;                                              // time change
cancel.name = `[CANCELLED] ${cancel.name}`;                                      // cancellation shows as a rename
rev2.sessions = rev2.sessions.filter((s) => s !== remove);                       // removed
rev2.sessions.push({ ...structuredClone(moveRoom), id: 999_001, name: 'Late-Added Session: Demo Papers', contentIds: moveRoom.contentIds!.slice(0, 2) }); // added
writeFileSync(join(DIR, 'rev-2.json'), JSON.stringify(rev2));
writeFileSync(join(DIR, 'version.json'), version(2));
run();
console.log(`\nDemo changes: room ${moveRoom.id}, time ${moveTime.id}, cancelled ${cancel.id}, removed ${remove.id}, added 999001`);
