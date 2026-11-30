CREATE TABLE IF NOT EXISTS private_calendar_entries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    owner_profile_id VARCHAR(128) NOT NULL,
    owner_auth_user_id VARCHAR(128) NOT NULL,
    entry_date DATE NOT NULL,
    entry_type VARCHAR(64) NOT NULL,
    source VARCHAR(64) NOT NULL DEFAULT 'manual',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_private_calendar_owner_date_source (owner_auth_user_id, owner_profile_id, entry_date, source)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
