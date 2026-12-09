CREATE TABLE IF NOT EXISTS voting_votes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    voting_id VARCHAR(128) NOT NULL,
    candidate_profile_id VARCHAR(128) NOT NULL,
    voter_profile_id VARCHAR(128) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_voting_votes_voting_voter (voting_id, voter_profile_id),
    KEY idx_voting_votes_voting_candidate (voting_id, candidate_profile_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
