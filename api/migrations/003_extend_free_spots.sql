ALTER TABLE free_spots
    ADD COLUMN budget_type ENUM('free', 'fixed', 'range') NULL DEFAULT NULL,
    ADD COLUMN budget_min DECIMAL(12,2) NULL DEFAULT NULL,
    ADD COLUMN budget_max DECIMAL(12,2) NULL DEFAULT NULL,
    ADD COLUMN duration_info VARCHAR(255) NULL DEFAULT NULL,
    ADD COLUMN capacity INT UNSIGNED NULL DEFAULT NULL,
    ADD COLUMN tech_status ENUM('available', 'partial', 'none') NULL DEFAULT NULL,
    ADD COLUMN tech_notes TEXT NULL DEFAULT NULL,
    ADD COLUMN booking_contact_user_id VARCHAR(128) NULL DEFAULT NULL;
