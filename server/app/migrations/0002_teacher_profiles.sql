-- Teacher sign-up and profile (CONTRACTS §6.11, AUTH-3, PROF-2, ADR-0040).
-- The account keeps the log-in name (the email, lower case) and the Argon2id hash; the profile holds
-- what the teacher chose to say about themselves. Students see only name, designation, institution
-- and verification.

-- Log-in names match without regard to letter case, so two spellings cannot be two accounts.
CREATE UNIQUE INDEX accounts_username_lower_idx ON accounts (lower(username));

CREATE TABLE teacher_profiles (
    username            text PRIMARY KEY REFERENCES accounts (username) ON DELETE CASCADE,
    name                text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    designation         text NOT NULL
        CHECK (designation IN ('teacher', 'lecturer', 'principal', 'training_officer', 'coordinator')),
    institution         text NOT NULL CHECK (char_length(institution) BETWEEN 1 AND 120),
    institution_type    text NOT NULL
        CHECK (institution_type IN
            ('school', 'junior_college', 'iti', 'polytechnic', 'degree_college', 'ngo')),
    district            text NOT NULL,
    office_hours        text CHECK (office_hours IS NULL OR char_length(office_hours) <= 120),
    verification_kind   text NOT NULL DEFAULT 'none'
        CHECK (verification_kind IN ('none', 'seed', 'email', 'invite')),
    verification_detail text
);
