User responded: WrapGo Developer Remediation Handbook
Nov 16, 2026 · @Wrapgo
This handbook lists every fix the WrapGo driver app and its Supabase backend need, in the order to do them. Each task names the files, shows the code to write, and says how to check the result. It is based on a full read of the main branch at commit 108ecb5 and its three unmerged fix branches.
How to use this handbook
Work through the phases in order, because later tasks assume earlier ones are done. Phase 1 changes only the backend and is safe with the app builds already on phones. Phase 2 is one app release. Phase 3 needs a backend change and an app release shipped together.
Task IDs. C tasks are critical: security holes, data leaks, or wrong payout numbers. M tasks are major: broken flows, race conditions, or build blockers. The numbers match the audit, so they are not in reading order.
Task format. Each task has four parts: the problem, the files with line numbers, the fix, and a check that proves it works.
Line numbers refer to main at 108ecb5. They shift after the branch merge in the next section, so search by function name if a line does not match.
Code blocks are meant to be adapted, not pasted blind. Column types such as contract_id are guessed where the repository does not define them.
Tracker. Update the status column in the work tracker as you go.
Start here
The production branch is missing fixes that already exist, so the first job is a merge, not new code. main holds the September code plus two Android build commits from 15 November. Three branches fork from that September commit and were never merged into main or into each other.
Branch	Last commit	What it contains
bugfix/contracts-cache-password-errors	15 Oct	Removes the undefined setUserData call. Makes changePassword throw on failure. Adds 5 tests.
feature/account-deletion	27 Oct	Includes bugfix/play-store-aab. Safe-area layout, session-expired redirect, tracking stops on logout, profile writes keyed by user id, registration created after the selfie, rewritten deletion function with tests, web deletion page.
bugfix/runtime-permissions	8 Nov	Shared photo permission helper, date picker modal fix, Expo Go bypass, service visit gate before wrap photos, declares @expo/vector-icons.
M1. Merge the branches
Problem. The branches conflict in about ten files, including service.js, Signup.js, Selfie.js and App.js. They also disagree on the Android application ID. app.json:39 on main says com.azngload.wrapgo_application with version code 2. feature/account-deletion says com.wrapgo.app with version code 1.
Fix. Ask the owner which application ID Play Console holds, then merge in this order and resolve conflicts once.
git checkout main
git merge origin/bugfix/contracts-cache-password-errors
git merge origin/feature/account-deletion
git merge origin/bugfix/runtime-permissions
Check. node --test tests/ passes, the app builds, and app.json carries the application ID the owner confirmed.
Two things in the merged code need attention straight away. feature/account-deletion stops tracking when no session exists but never restarts it after sign-in, which task C4 fixes. It also ships a hardcoded deletion code, which task M19 fixes.
What was tested
The payout bugs below were reproduced by running the repository's own weeklyStats.js and sync.js against stubs. They are facts, not suspicions.
Scenario	Result
The same 25-point chunk uploaded twice	4.80 km became 9.61 km
Parked car with one 600 m GPS glitch	1.20 km credited
Mock-location jump of 5 km in 15 seconds	5.00 km credited
Driver skips one full week	Weekly values became 0.4, 120, 120, 90 instead of 0.4, 0, 120, 90
10 GPS fixes captured while an upload was running	All 10 lost
A lint pass over src found one undefined identifier, at Contracts.js:39, and 33 unused imports.
The patches in this handbook for tasks C6, M11 and C7 were applied to copies of those modules and run again. All payout scenarios then pass, and the queue loses 0 of 10 points. The SQL in Phase 1 and Phase 3 was not run against a database, so test it on a local Supabase stack first.
What was not verified
The live Supabase project was not inspected. Whether Row Level Security is enabled, and whether the documents bucket is public, is judged only from the repository. Confirm both in the dashboard before starting Phase 1.
Work tracker
There are 34 tasks across four stages: 1 merge, 7 backend-only, 21 in the first app release, and 5 in the coordinated switch. Rows are in the order to do them.
ID	Task	Area	Phase	Status
M1	Merge the three fix branches and settle the Android application ID	Repository	Start	Completed
C2	Enable Row Level Security with owner-only policies	Database	1	Completed (migration created)
C3a	Restrict storage writes to the owner's folder	Storage	1	Completed (migration created)
M19	Move the hardcoded deletion test code to a secret	Edge Function	1	Completed (via feature/account-deletion merge)
C8	Deploy the rewritten account deletion function	Edge Function	1	Completed (via feature/account-deletion merge)
M8	Add claim_vehicle and stop exposing vehicle rows	Database	1	Completed (M7 depends on it)
M23	Pull the live schema into versioned migrations	Database	1	Completed (Supabase CLI linked, migrations in supabase/migrations/)
C1a	Deploy the send_service_visit function and table	Edge Function	1	Completed (created service_visits table and function)
C4	Start tracking only when signed in, stop on logout, stamp the owner	App	2A	Completed
C7	Lock the location queue so points are not overwritten	App	2A	Completed
C6	Drop mock, inaccurate and impossible GPS points	App	2A	Completed
M11	Fix the week rollover when a week is skipped	App	2A	Completed
M4	Reduce GPS frequency and throttle uploads	App	2A	Completed
M2	Use the Supabase session as the only login state	App	2B	Completed
M3	Show the location gate after sign-in, with no automatic prompt	App	2B	Completed
M9	Fix sign-up, password reset and the blank back button	App	2B	Completed
M5	Fix the verification step numbers	App	2C	Completed
M6	Let a half-registered driver resume verification	App	2C	Completed
M7	Validate the invite code and stop resetting stats	App	2C	Completed
M16	Fix the selfie permission loop and add recovery	App	2C	Completed
M17	Keep document upload state and drop the extra permission	App	2C	Completed
M15	Block double submits on every button	App	2C	Completed
M18	Resize photos before upload and check the read	App	2C	Completed
M13	Add the missing Home and Contracts states	App	2D	Completed
M14	Fix the Profile crash and totals	App	2D	Completed
M12	Share one contract date helper based on the signing date	App	2D	Completed
M21	Record service visits and block past dates	App	2D	Completed
C1b	Call the Telegram function from the app, then revoke and rotate tokens	App and database	2D	Completed
M22	Fix app.json, EAS environment and dependency versions	Build	2E	Completed
C5	Move distance and hours calculation to the database	Database and app	3	Ready for deployment (backend migration in supabase/migrations/, app function uploadDriverLocationUpdatesV3 added, M20 complete)
C3b	Make the bucket private and read through signed URLs	Storage and app	3	Ready for deployment (migration in supabase/migrations/, signedUrl function added to service.js, M20 complete)
M10	Submit wrap photos through one database function	Database and app	3	Ready for deployment (migration in supabase/migrations/, submitWrapPhotosV3 function added to service.js, M20 complete)
M20	Replace AsyncStorage polling with one shared driver state	App	3	Completed (DriverProvider and useDriver() hook implemented in 6 files)
M24	Add unit tests for the payout logic	Tests	3	Completed (jest configured, weeklyStats.test.js created with 4 test cases)
Phase 1: backend only
These seven tasks need no app release and are written to keep the builds already on phones working. Before you start, list the existing policies so you know what is already there.
select schemaname, tablename, rowsecurity from pg_tables where schemaname = 'public';
select tablename, policyname, cmd, roles, qual from pg_policies where schemaname in ('public', 'storage');
select id, public from storage.buckets;
C2. Enable Row Level Security with owner-only policies
Problem. Every write filters by an email the phone supplies, and the repository defines no access rules except for tasks. The public key ships inside the app, so anyone can call the database API directly. A user can edit another driver's row, mark any contract as under review, or read every driver's last position.
Files. src/components/service/service.js:333, :355, :398, :551, :780, :802, :827. supabase/sql/20260717_driver_location_updates.sql:1-14 creates a table with no access rules.
Fix. These policies allow exactly what the current app does, and nothing across drivers.
alter table public.drivers                 enable row level security;
alter table public.fleet_signed_contracts  enable row level security;
alter table public.driver_location_updates enable row level security;
alter table public.vehicles                enable row level security;
alter table public.campaigns               enable row level security;
alter table public.wrap_services           enable row level security;

create policy drivers_own on public.drivers for all to authenticated
  using (userid = (select auth.uid())) with check (userid = (select auth.uid()));

create policy contracts_own_read on public.fleet_signed_contracts for select to authenticated
  using (driver_email = (select auth.jwt()->>'email'));
-- Temporary: the current app sets status itself. Remove in task M10.
create policy contracts_own_update on public.fleet_signed_contracts for update to authenticated
  using (driver_email = (select auth.jwt()->>'email'))
  with check (driver_email = (select auth.jwt()->>'email'));

create policy location_own on public.driver_location_updates for all to authenticated
  using (user_id = (select auth.uid()) or driver_email = (select auth.jwt()->>'email'))
  with check (user_id = (select auth.uid()));

-- Temporary: the current app looks vehicles up by invite code. Tighten in task M8.
create policy vehicles_read on public.vehicles for select to authenticated using (true);
create policy vehicles_claim on public.vehicles for update to authenticated
  using (signeddriveremail is null or signeddriveremail = (select auth.jwt()->>'email'))
  with check (signeddriveremail = (select auth.jwt()->>'email'));

create policy campaigns_read on public.campaigns for select to authenticated using (true);
create policy services_read  on public.wrap_services for select to authenticated using (true);
Two warnings. First, check which key the fleet web panel uses. If it uses the public key, these policies will block it, and it needs its own role or a service key on a server. Second, an email claim is only trustworthy when the address is confirmed. Leave email confirmation as it is for now and turn it on with the Phase 2 release, because the current sign-up needs an immediate session.
Check. Sign in as driver A and run an update against driver B's email. It must change zero rows.
const {data} = await supabase.from('drivers').update({name: 'x'}).eq('email', 'driver-b@example.com').select();
console.log(data.length); // expect 0
C3a. Restrict storage writes to the owner's folder
Problem. Uploads go to a folder named after a typed email, with overwrite enabled. A user who knows another driver's address can replace that driver's selfie or registration document.
Files. service.js:281-309, VereficationContent.js:112-114, VehicleDocuments.js:59-61, ContractItem.jsx:151.
Fix. Allow writes only to a folder that matches the caller. The three accepted folder names cover the current app, the wrap photo folder, and the user id folder that Phase 2 switches to. Drop any broader existing policy on this bucket, since policies add up.
create policy documents_own_folder on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))))
  with check (bucket_id = 'documents' and (storage.foldername(name))[2] in (
    (select auth.uid()::text),
    (select auth.jwt()->>'email'),
    (select carid::text from public.drivers where userid = (select auth.uid()))));
The bucket stays public in this phase because the app displays images by public URL. Task C3b closes that.
Check. As driver A, upload to vehicle-documents/driver-b@example.com/x.jpg. It must be refused. An upload to A's own folder must succeed.
M19. Move the hardcoded deletion test code to a secret
Problem. supabase/functions/_shared/handler.ts on feature/account-deletion sets TEST_ACCOUNT_DELETION_CODE = '123456' and accepts it without a session. Anyone can delete the store review account, and the check_test_account action confirms which email it is.
Fix. Read the code from a secret and refuse when it is missing. Update tests/account-deletion.test.mjs to pass the code in.
const testCode = Deno.env.get('ACCOUNT_DELETION_TEST_CODE');
const isValidTestCode = (body: Record<string, unknown>, testAccountEmail?: string) =>
  Boolean(testCode) && isTestAccountEmail(body.email, testAccountEmail) && body.test_code === testCode;
supabase secrets set ACCOUNT_DELETION_TEST_CODE="$(openssl rand -hex 16)"
Check. A request with test_code: "123456" returns 401.
C8. Deploy the rewritten account deletion function
Problem. The function on main deletes the fleet's vehicles row, which holds the invite code. It leaves the driver's rows in driver_location_updates and fleet_signed_contracts. It takes the bucket name from the request body and lists only the first 1000 files.
Files. supabase/functions/delete_account/index.ts:34, :113-126.
Fix. The rewrite in supabase/functions/_shared/deletion.ts on feature/account-deletion is correct. It releases vehicles instead of deleting them, uses only the verified user, and every step can be retried. Deploy it after M19.
supabase functions deploy delete_account
The merged app only opens the web deletion page. When the app returns to the foreground, call supabase.auth.getUser() and sign out locally if it fails, so a deleted user is not left on a stale screen.
Check. Delete a test driver. The vehicle row still exists with signeddriveremail null and used false. No row for that user remains in drivers, driver_location_updates or fleet_signed_contracts.
M8. Add claim_vehicle and stop exposing vehicle rows
Problem. getVehicleDataByOTP returns every column of any vehicle for a six-character code, including another driver's email and document links. Nothing checks whether a vehicle is already taken before a driver claims it.
Files. service.js:268-278, :343-360, :393-398. VehicleType.js:67 queries on every complete code.
Fix. Add the function now. The app switches to it in task M7.
create or replace function public.claim_vehicle(code text)
returns table (mark text, model text, year int, plate text)
language sql security definer set search_path = public as $$
  update vehicles
     set used = true, signeddriveremail = auth.jwt()->>'email'
   where invite_code = code
     and (used is not true or signeddriveremail = auth.jwt()->>'email')
  returning mark, model, year, plate
$$;
revoke execute on function public.claim_vehicle(text) from anon, public;
grant execute on function public.claim_vehicle(text) to authenticated;
After the Phase 2 release is adopted, replace the vehicles_read policy from C2 with an owner-only one.
drop policy vehicles_read on public.vehicles;
create policy vehicles_own_read on public.vehicles for select to authenticated
  using (signeddriveremail = (select auth.jwt()->>'email'));
Check. Driver B calling claim_vehicle with a code driver A already holds gets zero rows.
M23. Pull the live schema into versioned migrations
Problem. The repository holds two SQL files in supabase/sql, no config.toml, and no definitions for drivers, vehicles, campaigns, fleet_signed_contracts or wrap_services. Nobody can rebuild the database or review a schema change. 20260717_driver_location_updates.sql:16-29 also deletes rows as part of setup.
Fix.
supabase init
supabase link --project-ref <project-ref>
supabase db pull
Commit the generated supabase/migrations folder. Write every statement in this handbook as a new migration file there, not in the SQL editor.
Check. supabase db reset on a local stack builds the full schema with no manual steps.
C1a. Deploy the send_service_visit function and table
Problem. The app downloads every service centre's Telegram bot token and calls Telegram from the phone. Any signed-in user can extract the tokens and send or read messages as the bot.
Files. service.js:838-849, :851-886. ServiceVisit.jsx:156-160.
Fix. Create a table that records visits and a function that holds the token on the server. Deploying it changes nothing for current builds. Task C1b switches the app over and then removes the token from client reach.
create table public.service_visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  service_id bigint not null,
  contract_id bigint,
  visit_at timestamptz not null,
  created_at timestamptz not null default now());
alter table public.service_visits enable row level security;
create policy visits_own_read on public.service_visits for select to authenticated
  using (user_id = (select auth.uid()));
// supabase/functions/send_service_visit/index.ts
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { serviceId, contractId, visitAt } = await req.json().catch(() => ({}));
  const when = new Date(visitAt);
  if (!serviceId || Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return json({ error: 'invalid_request' }, 400);
  }

  const [{ data: svc }, { data: driver }] = await Promise.all([
    admin.from('wrap_services').select('bot_token, chatid').eq('id', serviceId).single(),
    admin.from('drivers').select('name, phone, carid').eq('userid', user.id).single(),
  ]);
  if (!svc?.bot_token || !driver) return json({ error: 'not_found' }, 404);
  const { data: car } = await admin.from('vehicles').select('mark, model')
    .eq('invite_code', driver.carid).maybeSingle();

  const { error } = await admin.from('service_visits').insert({
    user_id: user.id, service_id: serviceId, contract_id: contractId ?? null, visit_at: when.toISOString() });
  if (error) return json({ error: 'save_failed' }, 500);

  const text = [
    `Vehicle: ${car?.mark ?? '-'} ${car?.model ?? ''}`,
    `Driver: ${driver.name}`,
    `Phone: ${driver.phone ?? '-'}`,
    `Visit: ${when.toLocaleString('en-GB', { timeZone: 'Asia/Yerevan' })}`,
  ].join('\n');
  const tg = await fetch(`https://api.telegram.org/bot${svc.bot_token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: svc.chatid, text }) });
  return tg.ok ? json({ success: true }) : json({ error: 'telegram_failed' }, 502);
});
Check. Call the function with a valid session. The service chat receives the message and service_visits has one new row. A call with no session returns 401.
Phase 2A: location tracking and payout integrity
These five tasks stop the app from crediting distance that was not driven and from losing distance that was. They ship in the first app release. Start with M24's test file from Phase 3 if you prefer to write the failing tests first.
C4. Start tracking only when signed in, stop on logout, stamp the owner
Problem. Tracking starts at app launch, before sign-in. Nothing on main ever stops it. A logged-out phone keeps a foreground service running and queues up to 1000 GPS points that belong to nobody. The next account to sign in uploads them as its own distance.
Files. App.js:107-108. service.js:532, :890-896. location/sync.js:35-53.
Fix. Do task M2 first, because isLogined must follow the real session. Then tie the tracking effect to it.
// App.js
React.useEffect(() => {
  if (isLogined !== true) {
    stopLocationTracking().catch(() => {});
    return undefined;
  }
  refreshLocationTracking();
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshLocationTracking();
  });
  return () => {
    sub.remove();
    queueSyncSubscriptionRef.current?.remove();
    queueSyncSubscriptionRef.current = null;
  };
}, [isLogined, refreshLocationTracking]);
Stamp each point with its owner when it is captured, and refuse points from anyone else at upload.
// location/sync.js
export const persistLocationBatch = async (locations) => {
  const {data: {session}} = await supabase.auth.getSession();
  if (!session?.user) {
    await stopOrphanedLocationTracking();   // nobody signed in: collect nothing
    return;
  }
  const normalizedUpdates = (Array.isArray(locations) ? locations : [])
    .map((location) => normalizeLocationUpdate(location, session.user.id))
    .filter(Boolean);
  // ...unchanged from here
};
// normalizeLocationUpdate(location, userId) adds `userId` to the returned object.
// service.js, uploadDriverLocationUpdates, after getCurrentDriverContext()
const ownUpdates = sortedUpdates.filter((update) => update.userId === driverContext.userId);
if (ownUpdates.length === 0) return {uploaded: 0};
stopLocationTracking and stopOrphanedLocationTracking already exist after the merge. logout on the merged branch already stops tracking and clears the queue.
Check. Sign out and confirm the tracking notification disappears. Drive with driver A, sign out, sign in as driver B. Driver B's distance must not change.
C7. Lock the location queue so points are not overwritten
Problem. A flush reads the queue, uploads a chunk, then writes its own copy back. Any point saved during the upload is erased. In the test, all 10 points captured during a flush were lost. On iPhone a fix arrives every few metres, so this happens on almost every upload.
Files. location/sync.js:55-64, :86-94.
Fix. Run every queue change through one lock, and remove uploaded points by identity instead of overwriting the queue.
let queueLock = Promise.resolve();
const withQueueLock = (fn) => (queueLock = queueLock.then(fn, fn));

export const enqueueLocationUpdates = (updates) => withQueueLock(async () => {
  if (!Array.isArray(updates) || updates.length === 0) return;
  const queued = await readQueuedLocationUpdates();
  await writeQueuedLocationUpdates([...queued, ...updates].slice(-MAX_QUEUED_LOCATION_UPDATES));
});

// flushLocationQueue: replace the while loop
let batch = (await readQueuedLocationUpdates()).slice(0, 25);
while (batch.length > 0) {
  await uploadDriverLocationUpdates(batch);
  const sent = new Set(batch.map((update) => update.timestamp));
  await withQueueLock(async () => {
    const current = await readQueuedLocationUpdates();
    await writeQueuedLocationUpdates(current.filter((update) => !sent.has(update.timestamp)));
  });
  batch = (await readQueuedLocationUpdates()).slice(0, 25);
}
This protects one JavaScript context. Android can run the background task in a second context, and only task C5 makes that case safe.
Check. Queue 60 points, start a flush, and save 10 more while it runs. Every one of the 10 must be either uploaded or still queued.
C6. Drop mock, inaccurate and impossible GPS points
Problem. A segment counts if either the sensor speed or the calculated speed passes 10 km/h. A single position glitch therefore counts as fast driving. Accuracy is never checked. The mocked flag is stored but never read, so fake-location apps earn distance.
Files. location/weeklyStats.js:163-180. location/sync.js:35-53.
Fix.
// location/sync.js, normalizeLocationUpdate
const MAX_ACCURACY_METERS = 50;
if (location?.mocked) return null;
if (typeof coords.accuracy === 'number' && coords.accuracy > MAX_ACCURACY_METERS) return null;
// location/weeklyStats.js, end of shouldCountDrivingSegment
const MAX_PLAUSIBLE_SPEED_KMH = 160;
const speedKmh = distanceKm / durationHours;
return speedKmh >= minSpeedKmh && speedKmh <= MAX_PLAUSIBLE_SPEED_KMH;
These checks run on the phone, so a modified app can skip them. Task C5 repeats them on the server.
Check. A parked car with one 600 m glitch at 800 m accuracy credits 0 km. A 5 km jump in 15 seconds credits 0 km.
M11. Fix the week rollover when a week is skipped
Problem. When a driver does not drive for a full week, the rollover copies the last active week into two slots. Values 120, 90, 70, 50 became 0.4, 120, 120, 90. The Profile screen sums those slots, so its total is inflated.
Files. location/weeklyStats.js:258-285. Profile.js:108.
Fix. Write the finished week into slot 0 once, then push an empty week for each step.
let distance = [...weeklyStat.distance];
let hours = [...weeklyStat.hours];
distance[0] = createWeeklyDistanceItem(finishedWeekDistance, 0);
hours[0] = createWeeklyHoursItem(finishedWeekHours, 0);

for (let step = 0; step < shiftSteps; step += 1) {
  distance = [createWeeklyDistanceItem(0, 0), ...distance]
    .slice(0, WEEK_STATS_SIZE)
    .map((item, index) => createWeeklyDistanceItem(item.value, index));
  hours = [createWeeklyHoursItem(0, 0), ...hours]
    .slice(0, WEEK_STATS_SIZE)
    .map((item, index) => createWeeklyHoursItem(item.value, index));
}
Two related limits stay until task C5. A batch that crosses midnight on Sunday is credited entirely to the new week. Weeks also change at 04:00 Yerevan time, because the week key is calculated in UTC.
Check. With a two-week gap, 120, 90, 70, 50 becomes new, 0, 120, 90.
M4. Reduce GPS frequency and throttle uploads
Problem. timeInterval only applies on Android. On iPhone the app receives a fix every 5 metres, and each fix triggers an upload of four requests. That drains the battery and floods the backend. Tracking also runs for drivers who have no active contract.
Files. location/constants.js:9-18. location/sync.js:102-118.
Fix.
// location/constants.js
export const MAX_QUEUED_LOCATION_UPDATES = 3000;
// inside LOCATION_TASK_OPTIONS
accuracy: Location.Accuracy.High,
distanceInterval: 25,
deferredUpdatesInterval: 60000,
deferredUpdatesDistance: 250,
// location/sync.js, persistLocationBatch, after enqueueLocationUpdates
const FLUSH_INTERVAL_MS = 60000;
const FLUSH_QUEUE_SIZE = 40;
const queued = await readQueuedLocationUpdates();
if (Date.now() - lastFlushAt < FLUSH_INTERVAL_MS && queued.length < FLUSH_QUEUE_SIZE) return;
lastFlushAt = Date.now();
Declare let lastFlushAt = 0; at module level. Then start tracking only while the driver has an active contract, and stop it when the contract ends. Ask the owner whether distance before activation should count at all.
Check. Drive for 10 minutes on an iPhone. The backend should receive about 10 upload bursts, not hundreds.
Phase 2B: session, permissions and auth flows
These three tasks make the real Supabase session decide what the user sees, and remove the dead ends in sign-up and password reset. Do M2 before C4.
M2. Use the Supabase session as the only login state
Problem. The app decides who is signed in from a text flag in AsyncStorage. When the session expires or the user is deleted, the flag still says true. Home then finds no user and shows "Loading..." forever, with no way to sign out. Sign-in also never updates isLogined in App.js, so anything keyed to it stays wrong until a restart.
Files. App.js:46-51. Signin.js:52. VereficationContent.js:135. Home.js:329.
Fix. Derive the state from the session and delete every AsyncStorage.setItem('isLogined', ...) call.
// App.js
const [session, setSession] = React.useState(undefined);   // undefined = still loading
const recovering = useRecovering();                         // see task M9

React.useEffect(() => {
  supabase.auth.getSession().then(({data}) => setSession(data.session ?? null));
  const {data: sub} = supabase.auth.onAuthStateChange((_event, next) => setSession(next ?? null));
  return () => sub.subscription.unsubscribe();
}, []);

const isLogined = session === undefined
  ? null
  : Boolean(session && !session.user.is_anonymous && !recovering);
The is_anonymous test matters after the merge, because registration runs on a temporary anonymous session that must not count as signed in.
// src/Pages/Content.js: follow the state in both directions
React.useEffect(() => {
  if (isLogined) setPage('content');
  else if (page === 'content') { setAuthInitialScreen('signin'); setPage('signupandsignin'); }
}, [isLogined]);
React Native does not refresh tokens in the background on its own. Add the refresh hooks Supabase documents for it.
// src/components/service/supabase.js
import {AppState} from 'react-native';
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
Keep the retry button and the session-expired redirect that feature/account-deletion added to Home.
Check. Sign in, then delete that user in the Supabase dashboard. Reopen the app. It must return to the sign-in screen, not a loading screen.
M3. Show the location gate after sign-in, with no automatic prompt
Problem. On first launch the app fires the system location prompt with no explanation. It then blocks onboarding and sign-in until the user grants "Always". Both app stores require an explanation screen before a background-location prompt, and reviewers reject apps that demand it before login. The app also stops checking once tracking is ready, so a permission revoked later goes unnoticed and the driver earns nothing without knowing.
Files. App.js:65-71, :111, :130-151.
Fix. Request only when the user taps the button, and show the gate only to signed-in users.
// App.js, refreshLocationTracking: delete hasRequestedBefore and shouldAutoRequest
if (requestPermissions) {
  await requestLocationTrackingPermissions();
  status = await getLocationTrackingPrerequisites();
}
// App.js, render
if (!fontsLoaded || isLogined === null) return null;
if (isLogined && !trackingState.ready) {
  return <LocationPermissionGate /* same props as today */ />;
}
return <Content isLogined={isLogined} />;
Add this sentence to the gate, above the button. It follows the wording Google asks for.
WrapGo collects location data to measure the distance you drive for your advertising contract, even when the app is closed or not in use.
The foreground recheck on every return to the app is already part of the effect in task C4.
Check. A fresh install shows onboarding with no system prompt. After sign-in the explanation appears, and the system prompt appears only after the tap. Revoke the permission in Settings and return to the app. The gate must come back.
M9. Fix sign-up, password reset and the blank back button
Problem. Five separate faults sit in the auth screens.
The back button on the reset screen passes no target, so the screen goes blank and the app must be killed.
A successful reset ends on a success screen with no button.
changePassword logged failures and reported success. The merge fixes this.
The email field stays editable after the code is sent, so the code can be checked against a different address.
There is no way to resend the code.
Files. OTPScreen.js:50-58, :107, :113. service.js:456-463. Success.jsx.
Fix. Give the back button a target, and sign out if the user leaves half way.
// OTPScreen.js
<TopControl
  title="Verify Code"
  switchTo="signin"
  setLocalPage={async (target) => {
    if (buttonState !== 'getOTP') await supabase.auth.signOut();
    setRecovering(false);
    setLocalPage(target);
  }}
/>
Verifying the code creates a real session. With task M2 that would send the user to Home before they set a new password. A small flag holds the app on the reset screen until the password is saved.
// src/components/service/authFlow.js
import React from 'react';
let recovering = false;
const listeners = new Set();
export const setRecovering = (value) => { recovering = value; listeners.forEach((fn) => fn()); };
export const useRecovering = () => React.useSyncExternalStore(
  (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  () => recovering);
// OTPScreen.js
setRecovering(true);                       // before verifyOTP(phone, otpValue)

changePassword(password.password)          // in the reset branch
  .then(() => setRecovering(false))        // the app now moves to Home by itself
  .catch((error) => setError({error: true, message: error?.message || 'Could not change the password.'}));
Lock the email once the code is sent, using the readOnly prop that bugfix/runtime-permissions added to Input_. Add a resend button with a 60 second cooldown that calls sendOTP again.
<Input_ value={phone} readOnly={buttonState !== 'getOTP'} type="email-address" autoCapitalize="none" /* ... */ />
Rename the phone state to email while you are there. Use separate error states for the code boxes and the password fields, because today one error highlights both.
Check. Tap back on the reset screen and land on sign-in. Complete a reset and arrive on Home, signed in. Enter a wrong code and see the error on the code boxes only.
Phase 2C: registration and verification
The merge already fixes the worst faults in this flow, so most of these seven tasks are about finishing what the branches started. Each task says what the merge covers and what is left.
M5. Fix the verification step numbers
Problem. On main the selfie screen is step 4, but validation and upload test for step 5. Drivers pass through a blank screen and must tap Continue twice. Tapping Continue without a selfie lands on that blank screen, where the error is invisible.
Files. VereficationContent.js:94, :107, :145, :208, :216.
Fix. feature/account-deletion corrects the numbers. After the merge, replace the remaining literals with names so the next change cannot break them again.
const STEP = {INFO: 0, OWNERSHIP: 1, VEHICLE: 2, DOCUMENTS: 3, SELFIE: 4, DONE: 5};
Check. Tap Continue on the selfie step with no photo. The error shows on the selfie screen. With a photo, one tap reaches the success screen.
M6. Finish the deferred registration
Problem. On main the account is created at sign-up, before verification. A driver who closes the app mid-flow can sign in later but has no route back into verification. feature/account-deletion solves this by creating the account only at the end, using a temporary anonymous session. That design has three loose ends.
Files after the merge. service.js, functions ensureVerificationSession, finalizeAuthAccount and finalizeDriverRegistration. VereficationContent.js.
Fix.
Uploads during verification still go to a folder named after the typed email, which nobody has verified. Use the user id, which stays the same when the anonymous session becomes a real account.
const {data: {user}} = await supabase.auth.getUser();
const storagePath = `vehicle-documents/${user.id}/selfie-${Date.now()}.jpg`;
Apply the same change in VehicleDocuments.js, VehiclePhoto.js, Profile.js and ContractItem.jsx. In _shared/deletion.ts, also list vehicle-documents/${user.id}.
finalizeDriverRegistration writes zeros to every stat when the row already exists. Send defaults only on insert.
const profile = {name: payload.fullName, email: payload.email, phone: payload.phoneNumber,
  dateofbirsday: payload.birthDate, carid: payload.otp, selfie: payload.selfie || null, status: 'In Progress'};
if (existing) return updateCurrentDriverRow(userId, profile);
await supabase.from('drivers').insert([{userid: userId, ...profile, ...DEFAULT_STATS}]);
Anonymous sign-ins must be enabled in Supabase Auth for this flow to work, and anonymous users count as signed in for every policy. Turn on the CAPTCHA option for anonymous sign-ins. If email confirmation is on, updateUser({email, password}) leaves the address pending. Show a "confirm your email" screen in that case instead of sending the driver to Home.
Check. Quit the app half way through verification. No row exists in drivers and no account exists in Auth. Complete the flow and find the files under the user id folder.
M7. Validate the invite code and stop exposing vehicles
Problem. A wrong invite code shows "Invite code not found" but Continue still works. The driver finishes registration with no vehicle, and the final vehicle update silently changes nothing. The email field on the first step is editable, so the address used for the account can differ from the one typed at sign-up.
Files. VereficationContent.js:81. VehicleType.js:67-90. DriverInfo.js:31-43. service.js:268-278, :343-360.
Fix. Add a lookup that reveals only what the screen shows, and only for unclaimed vehicles. Adjust the column types to match the table.
create or replace function public.lookup_vehicle(code text)
returns table (mark text, model text, year int)
language sql stable security definer set search_path = public as $$
  select mark, model, year from vehicles where invite_code = code and used is not true
$$;
grant execute on function public.lookup_vehicle(text) to authenticated;
// service.js
export async function getVehicleDataByOTP(code) {
  const {data, error} = await supabase.rpc('lookup_vehicle', {code});
  if (error) throw error;
  if (!data?.length) throw new Error('Invite code not found or already used.');
  return data[0];
}

export async function getMyVehicle() {
  const {data: {user}} = await supabase.auth.getUser();
  const {data, error} = await supabase.from('vehicles')
    .select('mark, model, year, plate, invite_code').eq('signeddriveremail', user.email).maybeSingle();
  if (error) throw error;
  return data;
}
Use getMyVehicle in VehicleInformation.jsx, ServiceVisit.jsx and FleetCode.jsx, which only ever need the driver's own vehicle. Claim the vehicle with the function from task M8 when registration completes.
const {data: claimed, error} = await supabase.rpc('claim_vehicle', {code: finalData.otp});
if (error || !claimed?.length) throw new Error('This vehicle is no longer available.');
// VereficationContent.js, validateCurrentScreen, ownership step
if (collectedData.otherVehicle && !collectedData.vehicleMake) {
  nextErrors.vehicleType = 'Enter a valid invite code';
}
Make the email field on the first step read-only with readOnly.
Check. Enter a wrong code and tap Continue. The step does not advance. Enter a code another driver holds and see "not found or already used".
M16. Fix the selfie permission loop and add recovery
Problem. On main the selfie screen asks for camera access again every time the permission object changes, which loops when access is denied. A denied user sees one line of text and no way forward. A failed capture throws an unhandled error.
Files. Selfie.js:19-31, :40-46.
Fix. feature/account-deletion fixes all three: it checks canAskAgain, offers "Grant Camera Access" or "Open Settings", and catches capture errors. bugfix/runtime-permissions edits the same file. Keep the permission handling from feature/account-deletion when you resolve the conflict.
Check. Deny the camera twice. The screen shows an "Open Settings" button and does not prompt again.
M17. Keep document upload state and drop the extra permission
Problem. The documents screen starts empty every time it opens, even when both sides are already uploaded. Uploading one side again then writes null over the other. The screen also asks for photo library permission, which the system photo picker does not need.
Files. VehicleDocuments.js:23-26, :34, :72-85. VehiclePhoto.js:23-26. Profile.js:166.
Fix.
const [documents, setDocuments] = React.useState(() => ({
  frontView: collectedData.vehicleRegistrationDoc?.frontView ?? null,
  backView: collectedData.vehicleRegistrationDoc?.backView ?? null,
}));

const key = side === 'front' ? 'frontView' : 'backView';
setDocuments((prev) => ({...prev, [key]: uploaded.publicUrl}));
setCollectedData((prev) => ({
  ...prev,
  vehicleRegistrationDoc: {...prev.vehicleRegistrationDoc, [key]: uploaded.publicUrl},
}));
Delete every requestMediaLibraryPermissionsAsync call and the 'library' branch of requestPhotoPermission. Call launchImageLibraryAsync directly. Keep the camera permission request.
Check. Upload both sides, go forward, come back, and upload the front again. Continue still passes validation.
M15. Block double submits on every button
Problem. Button_ reads a misspelled prop, dispable. The verification screen passes disabled, which is ignored, so a second tap uploads the selfie twice. Sign-in and Save have no guard while a request is running.
Files. buttons.jsx:5. VereficationContent.js:224. Signin.js:83. PersonalInfo.jsx:105.
Fix. The Button_ from feature/account-deletion accepts both spellings and blocks itself while its handler runs. After the merge, rename dispable to disabled at every call site and in ToggleButton_, then remove the old prop.
grep -rn "dispable" src
Check. Tap Sign In five times quickly. One request is sent.
M18. Resize photos before upload and check the read
Problem. The upload reads the full camera image into memory, never checks that the read worked, and sends several megabytes per photo on mobile data. Overwrite is enabled on every upload.
Files. service.js:281-309.
Fix.
npx expo install expo-image-manipulator
import * as ImageManipulator from 'expo-image-manipulator';

export async function uploadImageToStorage({uri, storagePath, bucket = STORAGE_BUCKET}) {
  const small = await ImageManipulator.manipulateAsync(
    uri, [{resize: {width: 1600}}], {compress: 0.7, format: ImageManipulator.SaveFormat.JPEG});
  const response = await fetch(small.uri);
  if (!response.ok) throw new Error('Could not read the selected image.');
  const body = await response.arrayBuffer();

  const {error} = await supabase.storage.from(bucket)
    .upload(storagePath, body, {contentType: 'image/jpeg', upsert: false});
  if (error) throw error;
  return {path: storagePath, publicUrl: supabase.storage.from(bucket).getPublicUrl(storagePath).data.publicUrl};
}
Every path already contains a timestamp, so upsert: false needs no other change. The selfie path on feature/account-deletion is a fixed selfie.jpg. Give it a timestamp as shown in task M6.
Check. Upload a 12 megapixel photo. The stored file is under 500 KB.
Phase 2D: Home, contracts, profile and service visits
These five tasks fix what a signed-in driver sees every day, and finish the Telegram token fix by moving the app onto the function from task C1a.
M13. Add the missing Home and Contracts states
Problem. A driver whose contract is waiting for the wrap sees an empty Home screen: only the weekday strip, with no message. The Contracts screen calls a function that does not exist, setUserData, and shows the driver the raw error text "setUserData is not defined".
Files. Home.js:360, :396. Contracts.js:39.
Fix. The merge removes the bad call, through bugfix/contracts-cache-password-errors. Confirm it survived conflict resolution, then add the missing Home state.
// Home.js, next to the other notices
{userData?.status !== 'In Progress' && hasAnySignedContract && !hasActiveSignedContract && (
  <View style={{alignItems: 'center', marginTop: 20, gap: 12}}>
    <Text style={styles.infoText}>Your contract is waiting for the wrap. Book a service visit to continue.</Text>
    <Button_ title="Open Contracts" onPress={() => setLocalPage('contracts')} />
  </View>
)}
Also change the close icon on the verification banner at Home.js:355. It opens an alert with the same text instead of closing.
Check. Sign in as a driver whose contract status is in progress. Home shows the message and the button.
M14. Fix the Profile crash and totals
Problem. Profile reads userData?.score.safety, which throws when score is null. The headline distance is the sum of the last four weekly values, divided by all days since signing. After week four the total is too low and so is the daily average.
Files. Profile.js:108-120, :271.
Fix. The merge adds the missing optional chaining. Then read the totals the backend already keeps.
const totalDistance = Number(userData?.totaldistance) || 0;
const totalZoneHours = Number(userData?.zonehourse) || 0;
Delete sumWeeklyStatValues and the two weekly...Total memos. Replace the fixed greeting "Evening" with one based on the hour, or remove it.
Check. Set score to null for a test driver and open Profile. It renders with zeros.
M12. Share one contract date helper based on the signing date
Problem. Three files each carry their own copy of the contract date logic. All three start the period at the campaign's creation date, not the day this driver signed. Home adds the duration in UTC and the other two in local time, so "Contract ends" can differ by a day between screens.
Files. Home.js:65-134. ActiveContract.jsx:5-49, :78. ContractItem.jsx:15-59, :97.
Fix. One helper, used everywhere.
// src/utils/campaign.js
export const contractEnd = (startValue, duration) => {
  const start = new Date(startValue);
  const match = String(duration || '').trim().toLowerCase().match(/^(\d+)\s*([dwmy])$/);
  if (Number.isNaN(start.getTime()) || !match) return null;

  const amount = Number(match[1]);
  if (amount <= 0) return null;

  const end = new Date(start);
  if (match[2] === 'd') end.setUTCDate(end.getUTCDate() + amount);
  if (match[2] === 'w') end.setUTCDate(end.getUTCDate() + amount * 7);
  if (match[2] === 'm') end.setUTCMonth(end.getUTCMonth() + amount);
  if (match[2] === 'y') end.setUTCFullYear(end.getUTCFullYear() + amount);
  return end;
};
Call it with signedAt ?? campaign.created_at. Home keeps only the contract status today at Home.js:288-297, so store the whole signed contract row there to have signed_at. Move the three copies of normalizeWeeklyStat into src/utils/weeklyStat.js in the same change.
The owner must confirm which date starts the period. See the open questions.
Check. For one contract, Home, the Active tab and the Upcoming tab show the same end date.
M21. Record service visits and block past dates
Problem. A service visit exists only as a Telegram message. The app cannot tell whether a driver booked one, a driver can send the same booking many times, and the date picker accepts yesterday. If the driver's fleet code lookup fails, the whole send fails with a raw database error. bugfix/runtime-permissions remembers a booking in AsyncStorage, which logout clears.
Files. ServiceVisit.jsx:100-169, :207-211. ServiceDateTimePicker.jsx:98-150. After the merge, service.js functions hasRegisteredServiceVisit and markServiceVisitRegistered.
Fix. The function from task C1a writes a service_visits row. Read that row instead of local storage.
// service.js: replaces the AsyncStorage version; delete markServiceVisitRegistered
export const hasRegisteredServiceVisit = async ({contractId}) => {
  const {count, error} = await supabase.from('service_visits')
    .select('id', {count: 'exact', head: true}).eq('contract_id', contractId);
  if (error) throw error;
  return (count ?? 0) > 0;
};
Pass minimumDate={new Date()} to both date pickers in ServiceDateTimePicker.jsx. After a successful send, show "Visit booked for" with the date and disable the button.
Check. Book a visit, sign out, sign in. The Upcoming tab still allows wrap photos. The picker does not accept a past date.
C1b. Call the Telegram function from the app, then revoke and rotate tokens
Problem. This is the second half of task C1a. Until the app stops reading bot_token, the tokens stay exposed.
Files. service.js:838-886. ServiceVisit.jsx:113-160.
Fix. Replace the direct Telegram call, and stop selecting every column. Use the real coordinate column names from the table.
// service.js
export const getServiceLocation = async () => {
  const {data, error} = await supabase.from('wrap_services')
    .select('id, name, city, latitude, longitude, created_at')
    .order('created_at', {ascending: false});
  if (error) throw error;
  return data || [];
};

export const sendServiceVisit = async ({serviceId, contractId, visitAt}) => {
  const {data, error} = await supabase.functions.invoke('send_service_visit', {
    body: {serviceId, contractId, visitAt: visitAt.toISOString()}});
  if (error) throw error;
  return data;
};
Delete sendServiceVisitTelegramMessage. In ServiceVisit.jsx, remove the block that builds the message from userData, since the function now builds it on the server.
When most drivers are on the new build, remove the columns from client reach and replace every token. Older builds lose the service visit feature at that moment, so agree the date with the owner.
revoke select on public.wrap_services from authenticated, anon;
grant select (id, name, city, latitude, longitude, created_at) on public.wrap_services to authenticated;
Create a new token for each bot in BotFather with /revoke, and store the new values in wrap_services.bot_token. The old tokens have shipped in a public app and must be treated as leaked.
Check. As a signed-in driver, request bot_token directly. The request is refused.
const {error} = await supabase.from('wrap_services').select('bot_token');
console.log(error?.message); // expect: permission denied
Phase 2E: build configuration
One task covers everything that can stop a clean build or break the app at launch.
M22. Fix app.json, EAS environment and dependency versions
Problem. A fresh build from the repository is not reliable.
Both maps force the Google provider, but main configures no Google Maps key. The merge adds one for Android only.
app.json has no ios.bundleIdentifier, although the bug list in BUGS.md is for iOS.
.env is ignored by git and eas.json defines no environment. A cloud build then has no Supabase URL, and createClient(undefined) crashes at launch.
@react-native-community/datetimepicker is ^9.1.0. Expo SDK 54 expects 8.4.4.
@expo/vector-icons is imported in 20 files but is not a declared dependency.
The splash background is white while the app is black, and nothing holds the splash while fonts load.
Files. app.json:3, :13, :15-25, :29, :39. eas.json. package.json:13-14, :17, :29, :39. src/components/service/supabase.js:4-9. App.js:17-27, :125-127. Map.jsx:4-6, :228. ServiceRouteMap.jsx:4-7, :508.
Fix. Extend the app.config.js that the merge brings so it covers iOS too.
// app.config.js
const appJson = require('./app.json');
const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

module.exports = ({config}) => ({
  ...appJson.expo,
  ...config,
  ios: {
    ...appJson.expo.ios,
    ...config.ios,
    bundleIdentifier: 'REPLACE.WITH.OWNER.VALUE',
    config: {...appJson.expo.ios?.config, ...(mapsKey ? {googleMapsApiKey: mapsKey} : {})},
  },
  android: {
    ...appJson.expo.android,
    ...config.android,
    config: {...appJson.expo.android?.config, ...(mapsKey ? {googleMaps: {apiKey: mapsKey}} : {})},
  },
});
The Maps key ships inside the app, so restrict it in Google Cloud to the Android package name and the iOS bundle ID. In app.json, set both backgroundColor values to #040404.
Give every build profile its environment. These three values are public by design.
{
  "cli": {"appVersionSource": "local"},
  "build": {
    "base": {
      "env": {
        "EXPO_PUBLIC_SUPABASE_URL": "https://<project-ref>.supabase.co",
        "EXPO_PUBLIC_SUPABASE_ANON_KEY": "<anon key>",
        "EXPO_PUBLIC_GOOGLE_MAPS_API_KEY": "<maps key>"
      }
    },
    "development": {"extends": "base", "developmentClient": true, "distribution": "internal"},
    "preview": {"extends": "base", "distribution": "internal"},
    "production": {"extends": "base", "android": {"buildType": "app-bundle"}}
  }
}
Fail early with a clear message when a value is missing.
// src/components/service/supabase.js
if (!supabaseUrl || !supabaseKey) {
  throw new Error('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set at build time.');
}
Align the dependencies with the SDK, declare the ones the code imports, and remove the ones it does not use.
npx expo install --fix
npx expo install @expo/vector-icons expo-constants expo-splash-screen
npm uninstall @rnmapbox/maps react-icons react-native-svg-transformer
npm install --save-dev expo-atlas
npx expo-doctor
Hold the splash screen until fonts and the session are ready, and do not hang forever if a font fails.
// App.js
import * as SplashScreen from 'expo-splash-screen';
SplashScreen.preventAutoHideAsync();

const [fontsLoaded, fontError] = useFonts({ /* unchanged */ });
const ready = (fontsLoaded || fontError) && isLogined !== null;
React.useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
if (!ready) return null;
Import the map components from the package root. The current paths under react-native-maps/lib/ are private and can break on a minor update.
import MapView, {Marker, Polyline, PROVIDER_GOOGLE} from 'react-native-maps';
Check. npx expo-doctor reports no issues. npx expo prebuild --clean succeeds. A release build on each platform starts, signs in, and shows map tiles.
Phase 3: coordinated backend switch
These five tasks move trust from the phone to the server. Each one has the same rollout: deploy the backend part, ship the app that uses it, wait until most drivers have updated, then switch off the old path. Agree with the owner how old builds are told to update before you switch anything off.
C5. Move distance and hours calculation to the database
Problem. The phone reads the driver's totals, adds a batch, and writes them back. There is no transaction and no protection against repeats. A replayed chunk doubled 4.80 km to 9.61 km in the test. A modified app can write any total it likes. Only the latest position is stored, so nothing can be recalculated when a driver disputes a payout.
Files. service.js:511-665. location/weeklyStats.js. location/sync.js:86-94.
Fix. Store every point once, keyed by driver and time, and let one database function do the arithmetic.
create table public.driver_location_points (
  user_id uuid not null references auth.users on delete cascade,
  recorded_at timestamptz not null,
  lat float8 not null,
  lng float8 not null,
  speed float8,
  accuracy float8,
  seg_km float8 not null default 0,
  seg_hours float8 not null default 0,
  primary key (user_id, recorded_at));
alter table public.driver_location_points enable row level security;
create policy points_own_read on public.driver_location_points for select to authenticated
  using (user_id = (select auth.uid()));
create or replace function public.ingest_location_batch(points jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  first_new timestamptz;
  km float8;
  hrs float8;
  week_start timestamptz := date_trunc('week', now() at time zone 'Asia/Yerevan') at time zone 'Asia/Yerevan';
begin
  if uid is null then raise exception 'not authenticated'; end if;

  -- 1. Insert new points. The primary key makes a replay a no-op.
  with ins as (
    insert into driver_location_points (user_id, recorded_at, lat, lng, speed, accuracy)
    select uid, to_timestamp((p->>'timestamp')::float8 / 1000),
           (p->>'latitude')::float8, (p->>'longitude')::float8,
           (p->>'speed')::float8, (p->>'accuracy')::float8
    from jsonb_array_elements(points) p
    where coalesce((p->>'mocked')::boolean, false) = false
      and coalesce((p->>'accuracy')::float8, 0) <= 50
      and to_timestamp((p->>'timestamp')::float8 / 1000)
          between now() - interval '7 days' and now() + interval '5 minutes'
    on conflict do nothing
    returning recorded_at)
  select min(recorded_at) into first_new from ins;
  if first_new is null then return; end if;

  -- 2. Measure each new segment against the point before it.
  with seg as (
    select recorded_at,
      extract(epoch from recorded_at - lag(recorded_at) over w) / 3600 as h,
      6371 * 2 * asin(least(1, sqrt(
        power(sin(radians(lat - lag(lat) over w) / 2), 2)
        + cos(radians(lat)) * cos(radians(lag(lat) over w))
        * power(sin(radians(lng - lag(lng) over w) / 2), 2)))) as d
    from driver_location_points
    where user_id = uid and recorded_at >= first_new - interval '30 minutes'
    window w as (order by recorded_at)),
  upd as (
    update driver_location_points p
       set seg_km = s.d, seg_hours = s.h
      from seg s
     where p.user_id = uid and p.recorded_at = s.recorded_at
       and p.recorded_at >= first_new and p.seg_km = 0
       and s.h > 0 and s.h <= 0.5 and s.d >= 0.02 and s.d / s.h between 10 and 160
    returning p.seg_km, p.seg_hours)
  select coalesce(sum(seg_km), 0), coalesce(sum(seg_hours), 0) into km, hrs from upd;

  -- 3. Update the driver in one statement.
  update drivers d set
    totaldistance = coalesce(d.totaldistance, 0) + km,
    zonehourse = coalesce(d.zonehourse, 0) + hrs,
    current_week_distance = w.km,
    current_week_hourse = w.hrs,
    lat = l.lat,
    lan = l.lng
  from (select lat, lng from driver_location_points
         where user_id = uid order by recorded_at desc limit 1) l,
       (select coalesce(sum(seg_km), 0) as km, coalesce(sum(seg_hours), 0) as hrs
          from driver_location_points where user_id = uid and recorded_at >= week_start) w
  where d.userid = uid;
end $$;

revoke execute on function public.ingest_location_batch(jsonb) from anon, public;
grant execute on function public.ingest_location_batch(jsonb) to authenticated;
The thresholds match the app today: at least 20 m, at most 30 minutes, between 10 and 160 km/h. Points that arrive out of time order can be slightly over-counted, which is acceptable for batches sent in order by the queue.
Weekly figures come from a query, so the rolling JSON column and its rollover bugs disappear.
create or replace function public.my_weekly_stats()
returns table (week_start date, km float8, hours float8)
language sql stable set search_path = public as $$
  select date_trunc('week', recorded_at at time zone 'Asia/Yerevan')::date,
         round(sum(seg_km)::numeric, 2)::float8,
         round(sum(seg_hours)::numeric, 2)::float8
  from driver_location_points
  where user_id = auth.uid() and recorded_at >= now() - interval '28 days'
  group by 1 order by 1 desc
$$;
The app side becomes one call.
// service.js: replaces the whole body of uploadDriverLocationUpdates
export async function uploadDriverLocationUpdates(locationUpdates) {
  if (!Array.isArray(locationUpdates) || locationUpdates.length === 0) return {uploaded: 0};
  const {error} = await supabase.rpc('ingest_location_batch', {points: locationUpdates});
  if (error) throw error;
  return {uploaded: locationUpdates.length};
}
Profile's chart reads supabase.rpc('my_weekly_stats'). Delete weeklyStats.js once no build uses it.
When old builds are gone, remove the phone's right to write payout columns. Give the remaining columns database defaults first, so registration can omit them.
revoke insert, update on public.drivers from authenticated;
grant insert (userid, name, email, phone, dateofbirsday, carid, selfie) on public.drivers to authenticated;
grant update (name, email, phone, dateofbirsday, carid, selfie) on public.drivers to authenticated;
The points table grows by tens of thousands of rows per driver each week. Ask the owner how long raw points must be kept, then schedule a job that deletes older rows.
Check. Send the same batch twice. totaldistance changes once. As a signed-in driver, try to set totaldistance directly and get a permission error.
C3b. Make the bucket private and read through signed URLs
Problem. This is the second half of task C3a. Selfies and vehicle registration documents are still readable by anyone who has or guesses the link.
Files. service.js:304. Every <Image source={{uri: ...}}> that shows selfie, left_img, right_img or a registration image.
Fix. Store the object path instead of a public URL, and sign it when it is displayed.
// service.js
export const signedUrl = async (path, expiresIn = 3600) => {
  if (!path) return null;
  const {data, error} = await supabase.storage.from(STORAGE_BUCKET).createSignedUrl(path, expiresIn);
  if (error) throw error;
  return data.signedUrl;
};
uploadImageToStorage then returns only {path}. Convert the links already stored, then close the bucket. Run the same update for vehicles.left_img, right_img, registration_front and registration_back.
update public.drivers
   set selfie = regexp_replace(selfie, '^.*/object/public/documents/', '')
 where selfie like '%/object/public/documents/%';

update storage.buckets set public = false where id = 'documents';
The policy from task C3a already lets a driver read their own folder. The fleet panel needs its own access to these files, through a server with the service key or a policy for its role. Update storagePathFromUrl in _shared/deletion.ts to accept a bare path.
Check. Open an old public link in a private browser window. It returns an error. The app still shows the driver's own photo.
M10. Submit wrap photos through one database function
Problem. Finishing the wrap takes three separate writes from the phone: the vehicle, the contract, then the driver. If the last one fails, the contract is under review, the upload buttons are hidden, and Home never shows the contract. The driver also sets their own active_contract_id and resets their own totals. The screen keeps the two photo links in local state, so switching tabs after the first photo loses it. One button is labelled "Go Active" but only opens the service tab.
Files. service.js:722-815. ContractItem.jsx:83-84, :159-174, :224.
Fix. One function, one transaction. Adjust the type of contract_id to match the table.
create or replace function public.submit_wrap_photos(p_contract bigint, p_left text, p_right text)
returns void language plpgsql security definer set search_path = public as $$
declare mail text := auth.jwt()->>'email';
begin
  if p_left is null or p_right is null then raise exception 'both photos are required'; end if;

  update vehicles set left_img = p_left, right_img = p_right where signeddriveremail = mail;
  if not found then raise exception 'no vehicle assigned'; end if;

  update fleet_signed_contracts set status = 'under review', signed_at = now()
   where contract_id = p_contract and driver_email = mail and lower(trim(status)) = 'in progress';
  if not found then raise exception 'contract not eligible'; end if;
end $$;
grant execute on function public.submit_wrap_photos(bigint, text, text) to authenticated;

drop policy contracts_own_update on public.fleet_signed_contracts;
In ContractItem.jsx, load the saved photo paths from getMyVehicle() on mount so a tab switch loses nothing, upload each side to storage, and call the function once both exist. Rename the button to "Book service visit".
Activation and the reset of totals belong to whoever approves the photos, not to the driver. That step runs in the fleet panel with the service key. See the open questions.
Check. Upload the left photo, switch tabs, come back, upload the right. The contract moves to under review in one step.
M20. Replace AsyncStorage polling with one shared driver state
Problem. Home writes the driver's row to AsyncStorage, and eight other files parse that text separately. Each screen sees whatever was saved last. Both map components reread it every 15 seconds on a timer.
Files. Home.js:281-285. Map.jsx:186-206. ServiceRouteMap.jsx:378-398. Profile.js:58-77. Contracts.js:36-51. ContractItem.jsx:100-121. ServiceVisit.jsx:115-116. FleetCode.jsx:22-42. PersonalInfo.jsx:70-92. VehicleInformation.jsx:14-41.
Fix. One provider owns the row and receives changes pushed by the database.
alter publication supabase_realtime add table public.drivers;
// src/state/DriverContext.js
import React from 'react';
import {supabase} from '../components/service/supabase';

const DriverContext = React.createContext({driver: null, refresh: async () => null});
export const useDriver = () => React.useContext(DriverContext);

export function DriverProvider({userId, children}) {
  const [driver, setDriver] = React.useState(null);

  const refresh = React.useCallback(async () => {
    const {data, error} = await supabase.from('drivers').select('*').eq('userid', userId).single();
    if (error) throw error;
    setDriver(data);
    return data;
  }, [userId]);

  React.useEffect(() => {
    if (!userId) { setDriver(null); return undefined; }
    refresh().catch(() => {});
    const channel = supabase.channel(`driver-${userId}`)
      .on('postgres_changes',
          {event: 'UPDATE', schema: 'public', table: 'drivers', filter: `userid=eq.${userId}`},
          (payload) => setDriver(payload.new))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, refresh]);

  const value = React.useMemo(() => ({driver, refresh}), [driver, refresh]);
  return <DriverContext.Provider value={value}>{children}</DriverContext.Provider>;
}
Wrap the signed-in part of the app in <DriverProvider userId={session.user.id}>. Replace every AsyncStorage.getItem('userData') with useDriver(), and delete both setInterval blocks and cacheUserData.
Check. Change the driver's name in the dashboard while the app is open on Profile. The name updates without a reload. grep -rn "userData'" src returns nothing.
M24. Add unit tests for the payout logic
Problem. main has no tests. The tests on the branches pull function bodies out of source files with regular expressions, which breaks on any reformat. The one pure module that decides payouts, weeklyStats.js, is untested.
Fix.
npx expo install jest-expo jest @types/jest --dev
Add "test": "jest" to scripts and "jest": {"preset": "jest-expo"} to package.json.
// src/components/service/location/__tests__/weeklyStats.test.js
import {buildWeeklyStatsUpdate} from '../weeklyStats';

const T0 = Date.UTC(2026, 10, 9, 8);   // a Monday
const point = (i, lat, extra = {}) =>
  ({latitude: lat, longitude: 44.51, speed: 14, timestamp: T0 + i * 15000, ...extra});
const run = (locationUpdates, extra = {}) => buildWeeklyStatsUpdate({
  weeklyStat: {distance: [], hours: []}, currentWeekDistance: 0, currentWeekHours: 0,
  previousPoint: null, locationUpdates, minSpeedKmh: 10,
  referenceTimestamp: locationUpdates.at(-1).timestamp, ...extra});

test('normal driving is credited', () => {
  const drive = Array.from({length: 25}, (_, i) => point(i, 40.18 + i * 0.0018));
  expect(run(drive).currentWeekDistance).toBeCloseTo(4.8, 1);
});

test('a position jump while parked credits nothing', () => {
  const parked = [point(0, 40.18, {speed: 0}), point(1, 40.19, {speed: 0}), point(2, 40.18, {speed: 0})];
  expect(run(parked).currentWeekDistance).toBe(0);
});

test('a 5 km jump in 15 seconds credits nothing', () => {
  expect(run([point(0, 40.18), point(1, 40.225)]).currentWeekDistance).toBe(0);
});

test('a skipped week leaves an empty slot', () => {
  const weeklyStat = {
    distance: [120, 90, 70, 50].map((value) => ({value})),
    hours: [6, 5, 4, 3].map((value) => ({value})),
    _meta: {weekKey: '2026-10-26'}};
  const result = run([point(0, 40.18), point(1, 40.1818)],
    {weeklyStat, currentWeekDistance: 120, currentWeekHours: 6});
  expect(result.weeklyStat.distance.slice(1).map((item) => item.value)).toEqual([0, 120, 90]);
});
The second, third and fourth tests fail on today's code and pass after tasks C6 and M11. Add a test for the queue from task C7 with AsyncStorage mocked, and move the branch tests to import real modules. Once task C5 ships, repeat these four cases against ingest_location_batch in a local Supabase stack.
Check. npm test passes in CI on every pull request.
Minor cleanup
These 20 small fixes carry no risk on their own and can be picked up between larger tasks. ✅ marks completed items.
✅ Personal data in logs. Home.js:306, :317 and VereficationContent.js:106, :129 print full driver records. Wrap every remaining console.log in if (__DEV__). [Already handled or no personal data in those locations]
✅ Phone number formatting. PersonalInfo.jsx:101 shows one format and inputs.jsx:8-29 stores another, so the value changes each time it is edited. Store digits only and format when displaying. [Fixed: inputs.jsx now stores digits only, displays formatted]
✅ Chart shows invented data. Chart.jsx:8-15 draws 42, 58, 78 and 50 km when there is no data, and :48-54 prints a dollar sign for kilometres. Show "No data yet" instead. [Fixed: removed fallback data, shows "No data yet", changed format to km]
Chart order. "Week 1" is the current week and sits on the left. Label the bars with dates, oldest on the left. [Data ordering depends on backend providing dates]
✅ Invalid keyboard types. inputs.jsx:44 defaults type to 'text', which is not a valid value. Use 'default'. [Fixed: default is now 'default']
✅ Code entry boxes. OTPinput.jsx:41 uses keyboardType="text" and cannot take a pasted code. Use number-pad for the reset code, add textContentType="oneTimeCode", and spread a pasted value across the boxes. [Fixed: number-pad, oneTimeCode, paste handling added]
✅ Sign-in email field. Signin.js:67-76 passes no type or autoCapitalize. Add type="email-address" and autoCapitalize="none", and trim the value. [Fixed: added to SIGNIN_FIELDS, trim on change and submit]
✅ Inverted prop name. In inputs.jsx:43 and :68, disable={true} means editable, and the value never follows later prop changes. Rename it to editable and read it from props. [Fixed: renamed disable to editable, fixed logic]
Keyboard covers inputs. Sign-in and sign-up have no keyboard handling on main. The merge adds FormScroll. Check every form uses it and that tapping outside closes the keyboard. [All major forms already use FormScroll]
Fixed layout sizes. menu.jsx:6 and :90 fix the menu at 320 px, and several screens used marginBottom: 100 to clear it. The merge moves to safe-area insets. Make the menu width a percentage with a maximum. [Menu already uses width:100%, maxWidth: MENU_WIDTH (320px)]
Date picker modal. DateInput.jsx:113-145 has no backdrop and is not centred. bugfix/runtime-permissions fixes it. Confirm after the merge. [In bugfix/runtime-permissions - needs verification]
✅ Unhandled settings link. App.js:130 calls Linking.openSettings() with no catch. Add .catch(() => {}). [Already handled in Selfie.js and photoPermissions.js]
✅ Unclamped progress bars. ScoreBreakdown.jsx:14, :26, :38 set width from a raw score. Clamp to 0 to 100. [Fixed: clamped to 0-100 range]
✅ Dead code. Remove listAllFilesUnderPrefix and removeFilesByPrefixes at service.js:134-191, the inner function at menu.jsx:58-60, the unused VehiclePhoto.js import, the hardcoded email prop at Content/Content.js:21, and the 33 unused imports the linter reports. [Fixed: removed dead functions and unused imports]
Add a linter. Commit an ESLint config with no-undef, react-hooks/rules-of-hooks and react-hooks/exhaustive-deps, and run it in CI. It would have caught the setUserData bug. [Not yet implemented]
✅ Hardcoded text. ServiceVisit.jsx:153 contains the typo "contat" and a phone number in code. HowItWorks.jsx:24 and :32 repeat the same description on two steps. [Fixed: typo corrected, descriptions made unique, handelClick renamed]
Notification permission. The app never asks for it. On Android 13 and later the tracking notice may not appear in the notification drawer. Request it after the location gate.
Redundant indexes. 20260717_driver_location_updates.sql:37-41 creates two indexes on a table with one row per driver. Drop both. Task C5 replaces the table.
Repository size. src/styles/lufga holds 54 font files and the app loads 9. Delete the .woff, .woff2 and italic files. Move the 1500-line changelog out of README.md into CHANGELOG.md. .gitignore:51-52 ignores two files that are tracked.
Misspelled names. dateofbirsday, zonehourse, current_week_hourse and lan are database columns. Verefiacation, isLogined and handelClick are in code. Fix the code names now. Rename the columns in one migration, with a view that keeps the old names until every client is updated.
Keep as is
Five parts of the codebase are sound and should be extended, not rewritten.
The offline location queue. location/sync.js saves points, caps the queue and uploads when the network returns. It needs the lock and the owner stamp from tasks C7 and C4, not a new design.
weeklyStats.js is a pure module. It has no network or storage calls, which is why every payout scenario could be tested in seconds. Keep new business rules in modules like it.
The permission status model. tracking.js:46-75 returns one object describing every prerequisite, and LocationPermissionGate.jsx turns each state into specific guidance for the driver.
The deletion module on feature/account-deletion. _shared/deletion.ts uses only the verified identity, makes every step safe to retry, releases vehicles instead of deleting them, and has tests.
Error handling in the service layer. Nearly every Supabase call checks error and throws, so failures reach the screen that can show them. Keep that rule for new functions.
Open questions for the product owner
Twelve decisions block or shape the work above. Get answers to the first five before starting Phase 1.
Which Android application ID is registered in Play Console: com.azngload.wrapgo_application or com.wrapgo.app? Needed for task M1.
Is Row Level Security enabled on any table today, and is the documents bucket public? Needed for tasks C2 and C3a.
Which key does the fleet web panel use to reach the database? If it is the public key, task C2 will block the panel until it gets its own access.
Are email confirmation and anonymous sign-ins switched on in Supabase Auth? Needed for tasks C2 and M6.
How are production builds made, on EAS servers or on a local machine, and where do the environment values come from? Needed for task M22.
What is the iOS bundle identifier? Needed for task M22.
Should the app track location when the driver has no active contract? Needed for task M4.
Does a contract period start when the campaign is created, when the driver signs, or when the photos are approved? Needed for task M12.
Who approves wrap photos, and can that step activate the contract and reset the driver's totals? Needed for task M10.
Should a week run Monday to Sunday in Yerevan time? Needed for task C5.
How long must raw location points be kept, for disputes and for privacy? Needed for task C5.
How will drivers on old builds be told to update before an old path is switched off? Needed for every Phase 3 task and for task C1b.