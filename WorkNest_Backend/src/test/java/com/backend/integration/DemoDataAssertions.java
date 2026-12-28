package com.backend.integration;

import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Invariants of the development dataset, never constraints on real customer budgets or emails. */
final class DemoDataAssertions {
    private DemoDataAssertions() {}

    static void verify(JdbcTemplate db) {
        assertEquals(1, db.queryForObject("SELECT @@FOREIGN_KEY_CHECKS", Integer.class));
        assertEquals(19, db.queryForObject(
                "SELECT COUNT(*) FROM account WHERE email LIKE '%@hcmute.edu.vn'", Integer.class));
        assertTrue(db.queryForObject("SELECT COUNT(*) FROM job", Integer.class) >= 73);
        check(db, "Old demo emails", "SELECT id FROM account WHERE email LIKE '%@fpt.edu.vn'");
        check(db, "Duplicate phones", "SELECT 1 FROM users GROUP BY phone_number HAVING COUNT(*) > 1");
        check(db, "Duplicate skills", """
                SELECT 1 FROM freelancer_skill GROUP BY freelancer_id, skill_id HAVING COUNT(*) > 1
                """);
        check(db, "Job budget, schedule or missing skills", """
                SELECT j.id FROM job j JOIN client c ON c.id = j.client_id
                LEFT JOIN (SELECT job_id, SUM(amount) amount, SUM(percent) pct, SUM(duration_days) days_total
                           FROM job_milestones GROUP BY job_id) m ON m.job_id = j.id
                WHERE j.from_price <= 0 OR j.to_price < j.from_price OR j.to_price > 20000000
                   OR j.from_price < c.from_price OR j.to_price > c.to_price
                   OR m.job_id IS NULL OR m.pct <> 100 OR m.amount <> j.to_price
                   OR m.days_total <> j.expected_duration_days
                   OR NOT EXISTS (SELECT 1 FROM job_skill s WHERE s.job_id = j.id)
                """);
        check(db, "Applications without job, wrong CV or premature reviews", """
                SELECT f.id FROM freelancer_job f LEFT JOIN job j ON j.id = f.job_id
                LEFT JOIN cv c ON c.id = f.cv_id
                WHERE j.id IS NULL OR (f.cv_id IS NOT NULL AND NOT (c.freelancer_id <=> f.freelancer_id))
                   OR f.applied_date < j.created_at OR f.applied_date > j.end_date
                   OR ((f.client_review_id IS NOT NULL OR f.freelancer_review_id IS NOT NULL)
                       AND NOT EXISTS (SELECT 1 FROM work_projects w WHERE w.freelancer_job_id = f.id
                                       AND w.status = 'COMPLETED'))
                """);
        check(db, "Missing screening answer", """
                SELECT f.id FROM freelancer_job f JOIN job_screening_questions q ON q.job_id = f.job_id
                WHERE f.status IN ('Applied','Approved','Cancelled','Rejected') AND q.required = 1
                  AND NOT EXISTS (SELECT 1 FROM freelancer_job_answers a
                                  WHERE a.freelancer_job_id = f.id AND a.question_id = q.id
                                  AND CHAR_LENGTH(TRIM(a.answer)) > 0)
                """);
        check(db, "Screening answers belong to the same job and application date", """
                SELECT a.id FROM freelancer_job_answers a JOIN freelancer_job f ON a.freelancer_job_id = f.id
                JOIN job_screening_questions q ON q.id = a.question_id
                WHERE q.job_id <> f.job_id OR NOT (a.created_at <=> f.applied_date)
                """);
        check(db, "Interview before application or for another client", """
                SELECT a.id FROM appointments a JOIN freelancer_job f ON a.freelancer_job_id = f.id
                JOIN job j ON j.id = f.job_id WHERE a.client_id <> j.client_id
                   OR a.created_at < f.applied_date OR a.start_time <= a.created_at
                """);
        check(db, "Project contract inconsistent with the application", """
                SELECT w.id FROM work_projects w JOIN freelancer_job f ON w.freelancer_job_id = f.id
                JOIN job j ON j.id = w.job_id
                WHERE w.created_at < f.applied_date OR w.created_at < f.status_changed_at
                   OR w.job_id <> f.job_id OR w.client_id <> j.client_id OR w.freelancer_id <> f.freelancer_id
                   OR w.budget NOT BETWEEN j.from_price AND j.to_price
                   OR w.budget <> (SELECT COALESCE(SUM(amount),0) FROM work_project_milestones m
                                   WHERE m.work_project_id = w.id)
                """);
        check(db, "Wallet balance differs from successful transactions", """
                SELECT p.id FROM payment p WHERE p.balance < 0 OR p.balance <> (
                    SELECT COALESCE(SUM(IF(t.activity = 'DEPOSIT', t.money, -t.money)), 0)
                    FROM transactions t WHERE t.payment_id = p.id AND t.status = 'SUCCESS')
                """);
        check(db, "Spending before funding", """
                SELECT 1 FROM (SELECT SUM(IF(activity = 'DEPOSIT', money, -money))
                        OVER (PARTITION BY payment_id ORDER BY created_at, id) AS subtotal
                        FROM transactions WHERE status = 'SUCCESS') ledger WHERE subtotal < 0
                """);
    }

    private static void check(JdbcTemplate db, String description, String query) {
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM (" + query + ") violations", Integer.class),
                description);
    }
}
