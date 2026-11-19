-- Light Learning server schema (CONTRACTS §5, §6).
-- Holds only what §5.4 allows. sync_events keeps no payload, so withdrawing consent leaves no trace
-- of an opportunity behind.

CREATE TABLE accounts (
    username      text PRIMARY KEY,
    password_hash text,
    role          text NOT NULL CHECK (role IN ('teacher', 'demo_teacher', 'admin'))
);

CREATE TABLE classes (
    class_code text PRIMARY KEY CHECK (class_code ~ '^[0-9]{6}$'),
    name       text NOT NULL,
    owner      text NOT NULL REFERENCES accounts (username),
    clock_mode text NOT NULL DEFAULT 'system' CHECK (clock_mode IN ('system', 'fixed')),
    fixed_at   timestamptz,
    CHECK ((clock_mode = 'fixed') = (fixed_at IS NOT NULL))
);
CREATE INDEX classes_owner_idx ON classes (owner);

CREATE TABLE students (
    profile_id         uuid PRIMARY KEY,
    class_code         text NOT NULL REFERENCES classes (class_code),
    first_name         text NOT NULL,
    joined_at          timestamptz NOT NULL,
    joined_seq         bigint NOT NULL,
    journey_stage      text NOT NULL DEFAULT 'discover'
        CHECK (journey_stage IN ('discover', 'learn', 'apply', 'family')),
    eligible_count     integer NOT NULL DEFAULT 0,
    near_count         integer NOT NULL DEFAULT 0,
    need_info_count    integer NOT NULL DEFAULT 0,
    not_eligible_count integer NOT NULL DEFAULT 0,
    applied_total      integer NOT NULL DEFAULT 0,
    near_gap_stuck     boolean NOT NULL DEFAULT false,
    last_active_at     timestamptz NOT NULL,
    snapshot_at        timestamptz,
    snapshot_seq       bigint,
    consent_level      text NOT NULL DEFAULT 'none'
        CHECK (consent_level IN ('none', 'basic', 'full')),
    consent_at         timestamptz,
    consent_seq        bigint,
    followed_up        boolean NOT NULL DEFAULT false,
    last_sync_at       timestamptz NOT NULL
);
CREATE INDEX students_class_idx ON students (class_code);

CREATE TABLE student_opportunities (
    profile_id     uuid NOT NULL REFERENCES students (profile_id) ON DELETE CASCADE,
    opportunity_id text NOT NULL,
    sensitive      boolean NOT NULL,
    status         text CHECK (status IN ('eligible', 'near', 'need_info')),
    gaps           jsonb NOT NULL DEFAULT '[]'::jsonb,
    result_at      timestamptz,
    result_seq     bigint,
    applied        boolean NOT NULL DEFAULT false,
    applied_at     timestamptz,
    applied_seq    bigint,
    PRIMARY KEY (profile_id, opportunity_id)
);

CREATE TABLE sync_events (
    event_id    uuid PRIMARY KEY,
    profile_id  uuid NOT NULL,
    type        text NOT NULL,
    seq         bigint NOT NULL,
    occurred_at timestamptz NOT NULL,
    received_at timestamptz NOT NULL
);
CREATE INDEX sync_events_profile_idx ON sync_events (profile_id);

CREATE TABLE app_settings (
    key   text PRIMARY KEY,
    value jsonb NOT NULL
);
