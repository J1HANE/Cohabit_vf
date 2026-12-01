ALTER TABLE conversation_messages
    ADD COLUMN marketplace_item_id BIGINT NULL,
    ADD COLUMN marketplace_item_title VARCHAR(160) CHARACTER SET utf8mb4 NULL;
