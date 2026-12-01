package com.cohabit.cohabit.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

@Component
public class ExpenseAutomationScheduler {
    public static final ZoneId ZONE = ZoneId.of("Africa/Casablanca");
    private static final Logger logger = LoggerFactory.getLogger(ExpenseAutomationScheduler.class);
    private final JdbcTemplate jdbc;
    private final ExpenseAutomationService service;

    public ExpenseAutomationScheduler(JdbcTemplate jdbc, ExpenseAutomationService service) {
        this.jdbc = jdbc;
        this.service = service;
    }

    @Scheduled(initialDelay = 15_000, fixedDelay = 60_000)
    public void run() {
        LocalDate today = LocalDate.now(ZONE);
        for (Long householdId : jdbc.queryForList("SELECT id FROM households WHERE suspended = FALSE ORDER BY id", Long.class)) {
            try {
                service.processHousehold(householdId, today);
            } catch (RuntimeException exception) {
                logger.error("Expense automation failed for household {}", householdId, exception);
            }
        }
    }
}
