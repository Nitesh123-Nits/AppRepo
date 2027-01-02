package com.example.investing;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** Turns due monthly plans into orders. Safe to run on several instances and to run again. */
public class SipScheduler {

    private final JdbcClient jdbc;
    private final OrderService orders;

    public SipScheduler(JdbcClient jdbc, OrderService orders) {
        this.jdbc = jdbc;
        this.orders = orders;
    }

    /**
     * Handles one batch. Call it until it returns 0.
     *
     * @param today   the current date in the market's time zone
     * @param through create orders for instalments due up to this date; later than today when the
     *                investor must be notified before the debit
     * @return the number of plans handled
     */
    @Transactional
    public int run(LocalDate today, LocalDate through, int batchSize) {
        if (through.isBefore(today)) {
            throw new IllegalArgumentException("through must not be before today");
        }
        List<Plan> due = jdbc.sql("""
                        SELECT id, investor_id, instrument_id, amount_minor, currency, anchor_day, next_due, end_date
                        FROM sip_plan WHERE status = 'ACTIVE' AND next_due <= :through
                        ORDER BY next_due, id LIMIT :limit FOR UPDATE SKIP LOCKED""")
                .param("through", through).param("limit", batchSize)
                .query((rs, n) -> new Plan(rs.getObject("id", UUID.class), rs.getObject("investor_id", UUID.class),
                        rs.getString("instrument_id"), rs.getLong("amount_minor"), rs.getString("currency"),
                        rs.getInt("anchor_day"), rs.getObject("next_due", LocalDate.class),
                        rs.getObject("end_date", LocalDate.class)))
                .list();
        due.forEach(plan -> schedule(plan, today, through));
        return due.size();
    }

    private void schedule(Plan plan, LocalDate today, LocalDate through) {
        LocalDate dueDate = plan.nextDue();
        while (!dueDate.isAfter(through) && !dueDate.isAfter(plan.endDate())) {
            LocalDate executionDate = businessDayOnOrAfter(dueDate);
            // After an outage, do not surprise the investor with several debits at once.
            boolean missed = executionDate.isBefore(today);
            UUID orderId = missed ? null : orders.create(plan.investorId(), "sip:" + plan.id() + ":" + dueDate,
                    plan.instrumentId(), plan.amountMinor(), plan.currency());
            jdbc.sql("""
                            INSERT INTO sip_instalment (plan_id, due_date, execution_date, order_id, status)
                            VALUES (:plan, :due, :execution, :order, :status)""")
                    .param("plan", plan.id()).param("due", dueDate).param("execution", executionDate)
                    .param("order", orderId, java.sql.Types.OTHER).param("status", missed ? "MISSED" : "ORDERED")
                    .update();
            dueDate = nextDue(dueDate, plan.anchorDay());
        }
        jdbc.sql("UPDATE sip_plan SET next_due = :next, status = :status WHERE id = :id")
                .param("next", dueDate).param("id", plan.id())
                .param("status", dueDate.isAfter(plan.endDate()) ? "COMPLETED" : "ACTIVE")
                .update();
    }

    /** Works from the chosen day, not from the last date: 31 January, 28 February, 31 March. */
    static LocalDate nextDue(LocalDate current, int anchorDay) {
        YearMonth next = YearMonth.from(current).plusMonths(1);
        return next.atDay(Math.min(anchorDay, next.lengthOfMonth()));
    }

    private LocalDate businessDayOnOrAfter(LocalDate date) {
        LocalDate candidate = date;
        while (candidate.getDayOfWeek() == DayOfWeek.SATURDAY || candidate.getDayOfWeek() == DayOfWeek.SUNDAY
                || isHoliday(candidate)) {
            candidate = candidate.plusDays(1);
        }
        return candidate;
    }

    private boolean isHoliday(LocalDate date) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM market_holiday WHERE day = :day)")
                .param("day", date).query(Boolean.class).single();
    }

    private record Plan(UUID id, UUID investorId, String instrumentId, long amountMinor, String currency,
                        int anchorDay, LocalDate nextDue, LocalDate endDate) { }
}
