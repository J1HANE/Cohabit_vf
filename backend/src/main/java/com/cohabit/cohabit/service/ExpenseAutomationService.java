package com.cohabit.cohabit.service;

import com.cohabit.cohabit.entity.Expense;
import com.cohabit.cohabit.entity.ExpenseShare;
import com.cohabit.cohabit.entity.User;
import com.cohabit.cohabit.repository.UserRepository;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

@Service
public class ExpenseAutomationService {
    private final JdbcTemplate jdbc;
    private final ExpenseService expenses;
    private final UserRepository users;
    private final NotificationService notifications;

    public ExpenseAutomationService(JdbcTemplate jdbc, ExpenseService expenses, UserRepository users,
                                    NotificationService notifications) {
        this.jdbc = jdbc;
        this.expenses = expenses;
        this.users = users;
        this.notifications = notifications;
    }

    public record PlanInput(@NotBlank @Size(max = 150) String label,
                            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal amount,
                            @NotNull Expense.Category category, @NotNull LocalDate nextDue, boolean active) {}
    public record Plan(long id, String label, BigDecimal amount, Expense.Category category, LocalDate nextDue, boolean active) {}
    public record Bill(long id, String label, BigDecimal amount, String category, LocalDate dueDate) {}
    public record Report(long id, LocalDate period, BigDecimal total, int expenseCount, List<CategoryTotal> categories) {}
    public record CategoryTotal(String category, BigDecimal amount) {}

    @Transactional(readOnly = true)
    public List<Plan> plans(long actorId) {
        long householdId = memberHousehold(actorId, false);
        return jdbc.query("SELECT * FROM recurring_expenses WHERE household_id = ? ORDER BY active DESC, label, id",
                (rs, row) -> new Plan(rs.getLong("id"), rs.getString("label"), rs.getBigDecimal("amount"),
                        Expense.Category.valueOf(rs.getString("category")), rs.getDate("next_due").toLocalDate(),
                        rs.getBoolean("active")), householdId);
    }

    @Transactional
    public void savePlan(long actorId, Long id, PlanInput input, LocalDate today) {
        long householdId = memberHousehold(actorId, true);
        if (input.nextDue().isBefore(today.withDayOfMonth(1))) {
            throw new IllegalArgumentException("La prochaine échéance doit être dans le mois en cours ou un mois futur.");
        }
        if (id == null) {
            jdbc.update("""
                    INSERT INTO recurring_expenses (household_id, label, amount, category, due_day, next_due, active)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """, householdId, input.label().strip(), input.amount(), input.category().name(),
                    input.nextDue().getDayOfMonth(), input.nextDue(), input.active());
        } else {
            var previousDates = jdbc.queryForList(
                    "SELECT next_due FROM recurring_expenses WHERE id = ? AND household_id = ?",
                    Date.class, id, householdId);
            if (previousDates.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            boolean rescheduled = !previousDates.get(0).toLocalDate().equals(input.nextDue());
            if (jdbc.update("""
                    UPDATE recurring_expenses SET label = ?, amount = ?, category = ?,
                    due_day = CASE WHEN next_due = ? THEN due_day ELSE ? END, next_due = ?, active = ?
                    WHERE id = ? AND household_id = ?
                    """, input.label().strip(), input.amount(), input.category().name(), input.nextDue(), input.nextDue().getDayOfMonth(),
                    input.nextDue(), input.active(), id, householdId) == 0) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            }
            // A generated bill may precede next_due. Editing its price must not silently skip that bill.
            if (rescheduled) {
                jdbc.update("DELETE FROM recurring_expense_bills WHERE recurring_id = ? AND paid = FALSE AND due_date >= ?",
                        id, today);
            } else {
                jdbc.update("""
                        UPDATE recurring_expense_bills SET label = ?, amount = ?, category = ?
                        WHERE recurring_id = ? AND paid = FALSE AND due_date >= ?
                        """, input.label().strip(), input.amount(), input.category().name(), id, today);
            }
        }
        generateBills(householdId, today);
    }

    @Transactional(readOnly = true)
    public List<Bill> bills(long actorId) {
        long householdId = memberHousehold(actorId, false);
        return pendingBills(householdId);
    }

    private List<Bill> pendingBills(long householdId) {
        return jdbc.query("""
                SELECT * FROM recurring_expense_bills WHERE household_id = ? AND paid = FALSE ORDER BY due_date, id
                """, (rs, row) -> new Bill(rs.getLong("id"), rs.getString("label"), rs.getBigDecimal("amount"),
                rs.getString("category"), rs.getDate("due_date").toLocalDate()), householdId);
    }

    @Transactional
    public long pay(long actorId, long billId, LocalDate today) {
        long householdId = memberHousehold(actorId, true);
        var rows = jdbc.queryForList("""
                SELECT * FROM recurring_expense_bills WHERE id = ? AND household_id = ? FOR UPDATE
                """, billId, householdId);
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var bill = rows.get(0);
        if (Boolean.TRUE.equals(bill.get("paid")) || "1".equals(String.valueOf(bill.get("paid")))) {
            Number expenseId = (Number) bill.get("expense_id");
            if (expenseId == null) throw new IllegalArgumentException("Cette échéance a déjà été enregistrée puis supprimée.");
            return expenseId.longValue();
        }
        List<User> members = users.findByHouseholdId(householdId);
        Expense expense = new Expense();
        expense.setHouseholdId(householdId);
        expense.setPayerId(actorId);
        expense.setLabel((String) bill.get("label"));
        expense.setAmount((BigDecimal) bill.get("amount"));
        expense.setCategory(Expense.Category.valueOf((String) bill.get("category")));
        expense.setExpenseDate(today);
        expense.setEmoji(expense.getCategory() == Expense.Category.RENT ? "🏠" : "📡");

        BigDecimal base = expense.getAmount().divide(BigDecimal.valueOf(members.size()), 2, RoundingMode.DOWN);
        int extra = expense.getAmount().subtract(base.multiply(BigDecimal.valueOf(members.size())))
                .movePointRight(2).intValueExact();
        var shares = new ArrayList<ExpenseShare>();
        for (int index = 0; index < members.size(); index++) {
            ExpenseShare share = new ExpenseShare();
            share.setUserId(members.get(index).getId());
            share.setShareAmount(base.add(index < extra ? new BigDecimal("0.01") : BigDecimal.ZERO));
            shares.add(share);
        }
        expense.setShares(shares);
        Expense saved = expenses.createExpense(expense, actorId);
        jdbc.update("UPDATE recurring_expense_bills SET paid = TRUE, expense_id = ? WHERE id = ?", saved.getId(), billId);
        return saved.getId();
    }

    @Transactional(readOnly = true)
    public List<Report> reports(long actorId) {
        long householdId = memberHousehold(actorId, false);
        return jdbc.query("SELECT * FROM monthly_expense_reports WHERE household_id = ? ORDER BY period DESC",
                (rs, row) -> {
                    long id = rs.getLong("id");
                    var categories = jdbc.query("""
                            SELECT category, amount FROM monthly_expense_report_categories WHERE report_id = ? ORDER BY amount DESC
                            """, (entry, index) -> new CategoryTotal(entry.getString(1), entry.getBigDecimal(2)), id);
                    return new Report(id, rs.getDate("period").toLocalDate(), rs.getBigDecimal("total"),
                            rs.getInt("expense_count"), categories);
                }, householdId);
    }

    // A household lock makes generation, payment and reminder deduplication safe across concurrent jobs and requests.
    @Transactional
    public void processHousehold(long householdId, LocalDate today) {
        if (jdbc.queryForList("SELECT id FROM households WHERE id = ? AND suspended = FALSE FOR UPDATE",
                Long.class, householdId).isEmpty()) return;
        generateBills(householdId, today);
        for (Bill bill : pendingBills(householdId)) {
            if (bill.dueDate().isAfter(today.plusDays(3))) continue;
            long daysOverdue = java.time.temporal.ChronoUnit.DAYS.between(bill.dueDate(), today);
            String stage = daysOverdue < 0 ? "before" : "late-" + daysOverdue / 7;
            if (claim(householdId, "bill-" + bill.id() + "-" + stage)) {
                notifyMembers(householdId, daysOverdue < 0 ? "Échéance à venir" : "Facture en attente",
                        bill.label() + " — " + bill.amount() + " MAD, échéance le " + bill.dueDate() + ".",
                        "/expenses/regular");
            }
        }
        remindUnpaidShares(householdId, today);
        generateReports(householdId, today);
    }

    private void generateBills(long householdId, LocalDate today) {
        var plans = jdbc.queryForList("SELECT * FROM recurring_expenses WHERE household_id = ? AND active = TRUE",
                householdId);
        for (var plan : plans) {
            LocalDate due = ((Date) plan.get("next_due")).toLocalDate();
            int day = ((Number) plan.get("due_day")).intValue();
            long id = ((Number) plan.get("id")).longValue();
            while (!due.isAfter(today.plusDays(3))) {
                jdbc.update("""
                        INSERT INTO recurring_expense_bills
                        (recurring_id, household_id, period, due_date, label, amount, category)
                        VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = id
                        """, id, householdId, due.withDayOfMonth(1), due, plan.get("label"), plan.get("amount"),
                        plan.get("category"));
                YearMonth nextMonth = YearMonth.from(due).plusMonths(1);
                due = nextMonth.atDay(Math.min(day, nextMonth.lengthOfMonth()));
            }
            jdbc.update("UPDATE recurring_expenses SET next_due = ? WHERE id = ?", due, id);
        }
    }

    private void remindUnpaidShares(long householdId, LocalDate today) {
        var debts = jdbc.queryForList("""
                SELECT s.id, s.user_id, e.id AS expense_id, e.label, e.expense_date,
                       s.share_amount - COALESCE(s.paid_amount, 0) AS remaining
                FROM expense_shares s JOIN expenses e ON e.id = s.expense_id
                JOIN users u ON u.id = s.user_id
                WHERE e.household_id = ? AND u.household_id = e.household_id AND u.suspended = FALSE
                  AND s.user_id <> e.payer_id AND s.share_amount > COALESCE(s.paid_amount, 0)
                  AND e.expense_date <= ?
                """, householdId, today.minusDays(7));
        for (var debt : debts) {
            long weeks = java.time.temporal.ChronoUnit.DAYS.between(
                    ((Date) debt.get("expense_date")).toLocalDate(), today) / 7;
            if (claim(householdId, "share-" + debt.get("id") + "-" + weeks)) {
                notifications.createNotification(((Number) debt.get("user_id")).longValue(), householdId,
                        "Part de dépense impayée", debt.get("label") + " — il vous reste " + debt.get("remaining")
                                + " MAD à rembourser.", "EXPENSE", "/expenses/" + debt.get("expense_id"));
            }
        }
    }

    private void generateReports(long householdId, LocalDate today) {
        Date firstExpense = jdbc.queryForObject("SELECT MIN(expense_date) FROM expenses WHERE household_id = ?",
                Date.class, householdId);
        LocalDate lastMonth = today.withDayOfMonth(1).minusMonths(1);
        LocalDate firstMonth = firstExpense == null ? lastMonth : firstExpense.toLocalDate().withDayOfMonth(1);
        if (firstMonth.isAfter(lastMonth)) firstMonth = lastMonth;
        for (LocalDate month = firstMonth; !month.isAfter(lastMonth); month = month.plusMonths(1)) {
            if (!jdbc.queryForList("SELECT id FROM monthly_expense_reports WHERE household_id = ? AND period = ?",
                    Long.class, householdId, month).isEmpty()) continue;
            var total = jdbc.queryForMap("""
                    SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
                    FROM expenses WHERE household_id = ? AND expense_date >= ? AND expense_date < ?
                    """, householdId, month, month.plusMonths(1));
            jdbc.update("INSERT INTO monthly_expense_reports (household_id, period, total, expense_count) VALUES (?, ?, ?, ?)",
                    householdId, month, total.get("total"), total.get("count"));
            long reportId = jdbc.queryForObject("SELECT id FROM monthly_expense_reports WHERE household_id = ? AND period = ?",
                    Long.class, householdId, month);
            jdbc.update("""
                    INSERT INTO monthly_expense_report_categories (report_id, category, amount)
                    SELECT ?, COALESCE(category, 'UNCATEGORIZED'), SUM(amount) FROM expenses
                    WHERE household_id = ? AND expense_date >= ? AND expense_date < ?
                    GROUP BY COALESCE(category, 'UNCATEGORIZED')
                    """, reportId, householdId, month, month.plusMonths(1));
            // Backfill older reports silently after downtime. Only the latest closed month sends a notification.
            if (month.equals(lastMonth)) {
                notifyMembers(householdId, "Récapitulatif mensuel disponible",
                        YearMonth.from(month) + " — " + total.get("count") + " dépenses, "
                                + total.get("total") + " MAD.", "/expenses/regular");
            }
        }
    }

    private boolean claim(long householdId, String key) {
        if (!jdbc.queryForList("SELECT notice_key FROM expense_automation_notices WHERE household_id = ? AND notice_key = ?",
                String.class, householdId, key).isEmpty()) return false;
        jdbc.update("INSERT INTO expense_automation_notices (household_id, notice_key) VALUES (?, ?)", householdId, key);
        return true;
    }

    private void notifyMembers(long householdId, String title, String message, String link) {
        for (User member : users.findByHouseholdId(householdId)) {
            if (!Boolean.TRUE.equals(member.getSuspended())) {
                notifications.createNotification(member.getId(), householdId, title, message, "EXPENSE", link);
            }
        }
    }

    private long memberHousehold(long actorId, boolean lock) {
        var households = jdbc.queryForList("""
                SELECT h.id FROM households h JOIN users u ON u.household_id = h.id
                WHERE u.id = ? AND u.suspended = FALSE AND h.suspended = FALSE
                """ + (lock ? " FOR UPDATE" : ""), Long.class, actorId);
        if (households.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return households.get(0);
    }
}
