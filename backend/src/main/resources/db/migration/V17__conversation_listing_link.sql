ALTER TABLE conversations
    ADD COLUMN listing_household_id BIGINT NULL,
    ADD CONSTRAINT fk_conversations_listing_household
        FOREIGN KEY (listing_household_id) REFERENCES households(id) ON DELETE SET NULL;
