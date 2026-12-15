CREATE TABLE IF NOT EXISTS personal_messages (
    id CHAR(32) NOT NULL,
    sender_profile_id VARCHAR(128) NOT NULL,
    recipient_profile_id VARCHAR(128) NOT NULL,
    message_text TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_personal_messages_sender_recipient (sender_profile_id, recipient_profile_id, created_at),
    KEY idx_personal_messages_recipient (recipient_profile_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
