import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

// Runs real PostgreSQL RLS locally. Auth, Storage metadata and roles are fixtures;
// hosted Auth delivery, Storage APIs and Realtime still require cloud checks.
const db = new PGlite();
let primaryClosed = false;
const admin = randomUUID(),
  resident = randomUUID(),
  other = randomUUID(),
  pending = randomUUID();
const duplicatePhone = randomUUID();
const actor = async (id) => {
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
};
const rows = async (sql, params) => (await db.query(sql, params)).rows;
const bootstrapSql = `
    create role anon; create role authenticated;
    create schema auth; create schema storage; create schema extensions;
    create table auth.users(id uuid primary key, email_confirmed_at timestamptz, phone text, phone_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text not null);
    create table public.unrelated_app_data(id integer primary key);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    -- PGlite fixture: preserves deterministic hash checking where pgcrypto is unavailable.
    create function extensions.digest(input text,algorithm text) returns bytea language sql immutable as $$ select decode(md5(input)||md5('fixture:'||input),'hex') $$;
    alter table storage.objects enable row level security;
    grant usage on schema public,auth,storage to authenticated,anon;
    grant all on storage.objects to authenticated;
    create publication supabase_realtime;
  `;
// Compare persisted records and effective policy/grant definitions, not object IDs.
const snapshot = async () => {
  const tables = await rows(
    "select schemaname,tablename from pg_tables where schemaname in ('public','auth','storage') order by schemaname,tablename",
  );
  const records = {};
  const quote = (name) => `"${name.replaceAll('"', '""')}"`;
  for (const { schemaname, tablename } of tables) {
    records[`${schemaname}.${tablename}`] = await rows(
      `select to_jsonb(t) as row from ${quote(schemaname)}.${quote(tablename)} t order by to_jsonb(t)::text`,
    );
  }
  return {
    records,
    policies: await rows(
      "select * from pg_policies where schemaname in ('public','storage') order by schemaname,tablename,policyname",
    ),
    grants: await rows(
      "select * from information_schema.role_table_grants where table_schema in ('public','storage') order by table_schema,table_name,grantee,privilege_type",
    ),
    columnGrants: await rows(
      "select * from information_schema.role_column_grants where table_schema in ('public','storage') order by table_schema,table_name,column_name,grantee,privilege_type",
    ),
    functions: await rows(
      "select p.oid::regprocedure::text as name,pg_get_functiondef(p.oid) as definition,p.proacl::text as grants from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by name",
    ),
  };
};
try {
  await db.exec(bootstrapSql);
  const setup = (
    await readFile(new URL("../supabase/setup.sql", import.meta.url), "utf8")
  ).replace(/create extension if not exists pgcrypto;/i, "");
  await db.exec(setup);
  console.log("complete schema executes: passed");
  assert.equal(
    (
      await rows(
        "select has_table_privilege('authenticated','public.profiles','select') as granted",
      )
    )[0].granted,
    true,
  );
  assert.equal(
    (
      await rows(
        "select has_table_privilege('authenticated','public.unrelated_app_data','select') as granted",
      )
    )[0].granted,
    false,
  );
  await db.exec(setup);
  console.log("complete setup is repeatable: passed");
  const phoneAuthMigration = await readFile(
    new URL(
      "../supabase/migrations/20261223090000_phone_auth_first_admin.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await db.exec(`
    create schema private;
    create table private.demo_config(id boolean primary key, setup_code_hash text);
    insert into private.demo_config values(true,'legacy-test-hash');
  `);
  await db.exec(phoneAuthMigration);
  await db.exec(phoneAuthMigration);
  assert.equal(
    (await rows("select to_regclass('private.demo_config') as table_name"))[0]
      .table_name,
    null,
  );
  console.log("phone auth and first-admin migration is repeatable: passed");
  await db.exec("reset role");
  for (const id of [admin, resident, other, pending, duplicatePhone])
    await db.query(
      "insert into auth.users(id,email_confirmed_at) values($1,now())",
      [id],
    );
  for (const [id, name, phone] of [
    [admin, "Test administrator", "7000000000"],
    [resident, "Test resident", "7000000001"],
    [other, "Test neighbor", "7000000002"],
  ]) {
    await actor(id);
    await db.query(
      "select public.register_member($1,'Street A','1','en','Resident',$2)",
      [name, phone],
    );
  }
  assert.equal(
    (
      await rows("select admin_role from public.profiles where id=$1", [admin])
    )[0].admin_role,
    "community_admin",
  );
  assert.equal(
    (
      await rows(
        "select count(*)::int as count from public.profiles where admin_role='community_admin'",
      )
    )[0].count,
    1,
  );
  assert.equal(
    (
      await rows("select bool_and(approved) as approved from public.profiles")
    )[0].approved,
    true,
  );
  console.log("first member becomes the only community admin: passed");
  await actor(pending);
  await db.query(
    "select public.register_member('Additional member','Street A','4','en','Resident','7000000003')",
  );
  assert.equal((await rows("select * from public.profiles")).length, 4);
  assert.equal(
    (
      await rows("select admin_role from public.profiles where id=$1", [
        pending,
      ])
    )[0].admin_role,
    "none",
  );
  await actor(duplicatePhone);
  await assert.rejects(
    db.query(
      "select public.register_member('Duplicate phone','Street A','5','en','Resident','7000000000')",
    ),
  );
  await actor(pending);
  await db.query(
    "insert into public.help_requests(author_id,title,body) values($1,'Help','Test help')",
    [pending],
  );
  console.log("new members join without admin review: passed");

  const chat = [resident, other].sort().join(":");
  await actor(resident);
  await db.query(
    "insert into public.member_blocks(blocker_id,blocked_id) values($1,$2)",
    [resident, other],
  );
  await assert.rejects(
    db.query(
      "insert into public.messages(chat_id,sender_id,recipient_id,body) values($1,$2,$3,'Blocked')",
      [chat, resident, other],
    ),
  );
  await actor(other);
  assert.equal((await rows("select * from public.member_blocks")).length, 0);
  await assert.rejects(
    db.query(
      "insert into public.messages(chat_id,sender_id,recipient_id,body) values($1,$2,$3,'Blocked reverse')",
      [chat, other, resident],
    ),
  );
  await actor(resident);
  await db.query("delete from public.member_blocks where blocker_id=$1", [
    resident,
  ]);
  await db.query(
    "insert into public.messages(chat_id,sender_id,recipient_id,body) values($1,$2,$3,'Allowed')",
    [chat, resident, other],
  );
  await actor(admin);
  assert.equal((await rows("select * from public.messages")).length, 0);
  console.log("private messaging and bilateral blocks: passed");

  await actor(resident);
  const report = (
    await rows(
      "insert into public.content_reports(reporter_id,target_type,target_id,reason) values($1,'member',$2,'Review this concern') returning id",
      [resident, other],
    )
  )[0].id;
  await actor(other);
  assert.equal((await rows("select * from public.content_reports")).length, 0);
  await assert.rejects(
    db.query("select public.review_content_report($1,'reviewed')", [report]),
  );
  await actor(admin);
  await db.query("select public.review_content_report($1,'reviewed')", [
    report,
  ]);
  assert.equal(
    (
      await rows("select status from public.content_reports where id=$1", [
        report,
      ])
    )[0].status,
    "reviewed",
  );
  console.log("reports and administrator review: passed");

  await actor(resident);
  const child = (
    await rows(
      "insert into public.child_reports(author_id,title,body) values($1,'Concern','Restricted details') returning id",
      [resident],
    )
  )[0].id;
  const escort = (
    await rows(
      "insert into public.escort_requests(author_id,title,body,street) values($1,'Gate at noon','Walk to the public bus stop','Street A') returning id",
      [resident],
    )
  )[0].id;
  await actor(other);
  assert.equal((await rows("select * from public.child_reports")).length, 0);
  await assert.rejects(
    db.query(
      "select public.update_care_request('child_reports',$1,'resolved')",
      [child],
    ),
  );
  await db.query(
    "select public.update_care_request('escort_requests',$1,'accepted')",
    [escort],
  );
  await actor(admin);
  await assert.rejects(
    db.query(
      "select public.update_care_request('escort_requests',$1,'accepted')",
      [escort],
    ),
  );
  assert.equal((await rows("select * from public.child_reports")).length, 1);
  await db.query(
    "select public.update_care_request('child_reports',$1,'resolved')",
    [child],
  );
  console.log(
    "restricted child reports and exclusive escort assignment: passed",
  );

  const callId = randomUUID();
  await actor(resident);
  await db.query("select public.record_call($1,$2,$3,'ringing')", [
    callId,
    resident,
    other,
  ]);
  await db.query(
    "insert into public.call_signals(call_id,sender_id,recipient_id,kind) values($1,$2,$3,'offer')",
    [callId, resident, other],
  );
  await actor(admin);
  assert.equal((await rows("select * from public.call_signals")).length, 0);
  assert.equal((await rows("select * from public.call_sessions")).length, 0);
  await actor(other);
  assert.equal((await rows("select * from public.call_signals")).length, 1);
  await db.query("select public.record_call($1,$2,$3,'ended')", [
    callId,
    resident,
    other,
  ]);
  console.log("private call signalling and history: passed");

  await actor(resident);
  const camera = (
    await rows(
      "insert into public.cctv_cameras(owner_id,street,description) values($1,'Street A','Public gate') returning id",
      [resident],
    )
  )[0].id;
  await actor(other);
  const request = (
    await rows(
      "insert into public.cctv_requests(camera_id,requester_id,reason) values($1,$2,'Review gate at noon') returning id",
      [camera, other],
    )
  )[0].id;
  await actor(resident);
  await db.query("select public.review_footage_request($1,'approved')", [
    request,
  ]);
  const path = `${resident}/${request}/clip.webm`;
  await db.query(
    "insert into storage.objects(bucket_id,name) values('camera-footage',$1)",
    [path],
  );
  await db.query("select public.attach_footage($1,$2)", [request, path]);
  await actor(admin);
  assert.equal(
    (
      await rows(
        "select * from storage.objects where bucket_id='camera-footage'",
      )
    ).length,
    0,
  );
  await actor(other);
  assert.equal(
    (
      await rows(
        "select * from storage.objects where bucket_id='camera-footage'",
      )
    ).length,
    1,
  );
  await db.exec("reset role");
  await db.query(
    "update public.cctv_requests set expires_at=now()-interval '1 second' where id=$1",
    [request],
  );
  await actor(other);
  assert.equal(
    (
      await rows(
        "select * from storage.objects where bucket_id='camera-footage'",
      )
    ).length,
    0,
  );
  console.log("footage owner upload, recipient access and expiry: passed");
  await db.exec("reset role");
  let beforeRerun = await snapshot();
  for (const migration of [
    setup,
    setup,
    phoneAuthMigration,
    phoneAuthMigration,
  ]) {
    await db.exec(migration);
    const afterRerun = await snapshot();
    assert.deepEqual(afterRerun.records, beforeRerun.records);
    assert.deepEqual(afterRerun.policies, beforeRerun.policies);
    assert.deepEqual(afterRerun.grants, beforeRerun.grants);
    assert.deepEqual(afterRerun.columnGrants, beforeRerun.columnGrants);
    beforeRerun = afterRerun;
  }
  console.log(
    "populated schema and migration reruns preserve records and access rules: passed",
  );
  await actor(resident);
  await assert.rejects(db.query("select public.clear_demo_activity()"));
  await actor(admin);
  await db.query("select public.clear_demo_activity()");
  await db.exec("reset role");
  assert.equal(
    (await rows("select count(*)::integer as n from public.alerts"))[0].n,
    0,
  );
  assert.equal(
    (await rows("select count(*)::integer as n from public.messages"))[0].n,
    0,
  );
  assert.equal(
    (await rows("select count(*)::integer as n from public.profiles"))[0].n,
    4,
  );
  console.log("admin-only demo activity reset: passed");
  // Release the first PostgreSQL instance before booting the recovery fixture.
  await db.close();
  primaryClosed = true;

  // Reproduce a partially applied older setup with the policy from error 42710.
  const partial = new PGlite();
  try {
    await partial.exec(bootstrapSql);
    await partial.exec(`
      create table public.streets(id uuid primary key default gen_random_uuid(),name text not null unique,created_at timestamptz not null default now());
      alter table public.streets enable row level security;
      create policy "streets read" on public.streets for select to authenticated using(true);
      insert into public.streets(name) values('Existing street');
    `);
    const existing = (await partial.query("select * from public.streets")).rows;
    await partial.exec(setup);
    assert.deepEqual(
      (
        await partial.query(
          "select * from public.streets where name='Existing street'",
        )
      ).rows,
      existing,
    );
    assert.equal(
      (
        await partial.query(
          "select count(*)::integer as total from pg_policies where schemaname='public' and tablename='streets' and policyname='streets read'",
        )
      ).rows[0].total,
      1,
    );
    console.log(
      "partial setup with an existing streets policy recovers without data loss: passed",
    );
  } finally {
    await partial.close();
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (!primaryClosed) await db.close();
}
