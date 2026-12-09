CREATE TABLE IF NOT EXISTS voting_applications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    voting_id VARCHAR(128) NOT NULL,
    applicant_profile_id VARCHAR(128) NOT NULL,
    applicant_name VARCHAR(255) NOT NULL,
    genre VARCHAR(128) NOT NULL,
    pitch TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('submitted', 'withdrawn') NOT NULL DEFAULT 'submitted',
    PRIMARY KEY (id),
    UNIQUE KEY uq_voting_applications_voting_applicant (voting_id, applicant_profile_id),
    KEY idx_voting_applications_voting_status (voting_id, status),
    KEY idx_voting_applications_status_voting (status, voting_id),
    KEY idx_voting_applications_applicant_status (applicant_profile_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
