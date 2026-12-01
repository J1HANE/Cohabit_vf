CREATE TABLE recurring_expenses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    household_id BIGINT NOT NULL,
    label VARCHAR(150) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    category VARCHAR(24) NOT NULL,
    due_day INT NOT NULL,
    next_due DATE NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);
CREATE TABLE recurring_expense_bills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    recurring_id BIGINT NOT NULL,
    household_id BIGINT NOT NULL,
    period DATE NOT NULL,
    due_date DATE NOT NULL,
    label VARCHAR(150) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    category VARCHAR(24) NOT NULL,
    expense_id BIGINT NULL,
    paid BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (recurring_id, period),
    FOREIGN KEY (recurring_id) REFERENCES recurring_expenses(id) ON DELETE CASCADE,
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
    FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE SET NULL
);
CREATE TABLE expense_automation_notices (
    household_id BIGINT NOT NULL,
    notice_key VARCHAR(100) NOT NULL,
    PRIMARY KEY (household_id, notice_key),
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);
CREATE TABLE monthly_expense_reports (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    household_id BIGINT NOT NULL,
    period DATE NOT NULL,
    total DECIMAL(14,2) NOT NULL,
    expense_count INT NOT NULL,
    UNIQUE (household_id, period),
    FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);
CREATE TABLE monthly_expense_report_categories (
    report_id BIGINT NOT NULL,
    category VARCHAR(24) NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    PRIMARY KEY (report_id, category),
    FOREIGN KEY (report_id) REFERENCES monthly_expense_reports(id) ON DELETE CASCADE
);
