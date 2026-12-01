CREATE TABLE incidents (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    household_id BIGINT       NOT NULL,
    title        VARCHAR(160) NOT NULL,
    description  TEXT         NOT NULL,
    category     VARCHAR(20)  NOT NULL,
    priority     VARCHAR(20)  NOT NULL,
    status       VARCHAR(20)  NOT NULL DEFAULT 'NEW',
    created_at   TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_incidents_household FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    INDEX idx_incidents_household_created (household_id, created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
