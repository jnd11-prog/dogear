/** Raise this when SCHEMA changes. Every statement has to be safe to run again. */
export const SCHEMA_VERSION = 4;

// The first five tables are the ones Better Auth asks for (npx auth generate).
export const SCHEMA = `
create table if not exists "user" (
  "id" text primary key, "name" text not null, "email" text not null unique,
  "emailVerified" boolean not null, "image" text,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create table if not exists "session" (
  "id" text primary key, "expiresAt" timestamptz not null, "token" text not null unique,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
  "ipAddress" text, "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);
create index if not exists "session_userId_idx" on "session" ("userId");
create table if not exists "account" (
  "id" text primary key, "accountId" text not null, "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text, "refreshToken" text, "idToken" text,
  "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  "scope" text, "password" text,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create index if not exists "account_userId_idx" on "account" ("userId");
create table if not exists "verification" (
  "id" text primary key, "identifier" text not null, "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create index if not exists "verification_identifier_idx" on "verification" ("identifier");
create table if not exists "rateLimit" (
  "id" text primary key, "key" text not null unique, "count" integer not null,
  "lastRequest" bigint not null
);

create table if not exists profile (
  user_id text primary key references "user" ("id") on delete cascade,
  handle text not null unique check (handle = lower(handle)),
  name text not null,
  bio text not null default '',
  visibility text not null default 'friends' check (visibility in ('public', 'friends', 'private')),
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

-- One row for each book or article, shared by everyone who logs it.
create table if not exists work (
  id integer generated always as identity primary key,
  key text not null unique,
  kind text not null check (kind in ('book', 'article')),
  title text not null,
  author text not null default '',
  year integer,
  cover integer check (cover > 0),
  isbn text,
  url text,
  site text,
  check ((kind = 'article') = (url is not null))
);

create table if not exists entry (
  id integer generated always as identity primary key,
  user_id text not null references profile (user_id) on delete cascade,
  work_id integer not null references work (id),
  status text not null check (status in ('read', 'reading', 'want')),
  rating smallint check (rating between 1 and 10),
  review text not null default '',
  spoilers boolean not null default false,
  read_on date,
  favorite boolean not null default false,
  -- Imported rows stay out of friends' feeds until the reader edits them.
  imported boolean not null default false,
  logged_at timestamptz not null default now(),
  unique (user_id, work_id),
  check (status = 'read' or (rating is null and review = '' and read_on is null))
);
-- Themes and feelings took the place of star ratings. The old ratings stay in their column unused,
-- and four stars or more became "I'd pass this on" once, when the columns were added.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = current_schema()
      and table_name = 'entry' and column_name = 'pass_on') then
    alter table entry add column themes text[] not null default '{}',
      add column feelings text[] not null default '{}',
      add column pass_on boolean not null default false;
    update entry set pass_on = true where rating >= 8;
  end if;
end $$;
create index if not exists entry_work_idx on entry (work_id);
create index if not exists entry_feed_idx on entry (user_id, logged_at desc);

create table if not exists friendship (
  asker text not null references profile (user_id) on delete cascade,
  answerer text not null references profile (user_id) on delete cascade,
  accepted boolean not null default false,
  -- True when the answerer joined dogear through the asker's invite link.
  brought boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (asker, answerer),
  check (asker <> answerer)
);
create unique index if not exists friendship_pair_idx
  on friendship (least(asker, answerer), greatest(asker, answerer));
create index if not exists friendship_answerer_idx on friendship (answerer);

create table if not exists entry_like (
  user_id text not null references profile (user_id) on delete cascade,
  entry_id integer not null references entry (id) on delete cascade,
  primary key (user_id, entry_id)
);
create index if not exists entry_like_entry_idx on entry_like (entry_id);

create table if not exists block (
  blocker text not null references profile (user_id) on delete cascade,
  blocked text not null references profile (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists block_blocked_idx on block (blocked);

-- A report outlives the reporter's account, without their name. It goes when the reported reader does.
create table if not exists report (
  id integer generated always as identity primary key,
  reporter text references profile (user_id) on delete set null,
  reported text not null references profile (user_id) on delete cascade,
  reason text not null check (reason in ('harassment', 'hate', 'sexual', 'spam', 'other')),
  details text not null default '',
  created_at timestamptz not null default now(),
  handled boolean not null default false
);
create index if not exists report_reporter_idx on report (reporter, created_at);

-- How often each connection used the AI today. The visitor is a keyed hash that changes every day.
create table if not exists ai_use (
  day date not null,
  visitor text not null,
  kind text not null,
  uses integer not null,
  primary key (day, visitor, kind)
);
`;
