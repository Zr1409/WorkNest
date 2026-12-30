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
                UNION ALL
                SELECT 1 FROM job_skill GROUP BY job_id, skill_id HAVING COUNT(*) > 1
                """);
        check(db, "Repeated application or screening answer", """
                SELECT 1 FROM freelancer_job GROUP BY freelancer_id, job_id HAVING COUNT(*) > 1
                UNION ALL
                SELECT 1 FROM freelancer_job_answers GROUP BY freelancer_job_id, question_id HAVING COUNT(*) > 1
                """);
        check(db, "Obsolete employer budget", """
                SELECT id FROM client WHERE from_price IS NOT NULL OR to_price IS NOT NULL OR type_price IS NOT NULL
                """);
        check(db, "Job budget, schedule or missing skills", """
                SELECT j.id FROM job j
                LEFT JOIN (SELECT job_id, SUM(amount) amount, SUM(percent) pct, SUM(duration_days) days_total
                           FROM job_milestones GROUP BY job_id) m ON m.job_id = j.id
                WHERE j.from_price <= 0 OR j.to_price < j.from_price OR j.to_price > 20000000
                   OR m.job_id IS NULL OR m.pct <> 100 OR m.amount NOT BETWEEN j.from_price AND j.to_price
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
        check(db, "Reviews must each belong to a single application", """
                SELECT r.id FROM client_review r LEFT JOIN freelancer_job f ON f.client_review_id = r.id
                GROUP BY r.id HAVING COUNT(f.id) <> 1
                UNION ALL
                SELECT r.id FROM freelancer_review r LEFT JOIN freelancer_job f ON f.freelancer_review_id = r.id
                GROUP BY r.id HAVING COUNT(f.id) <> 1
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
        check(db, "Placeholder or another applicant's portfolio", """
                SELECT a.id FROM freelancer_job_answers a JOIN freelancer_job f ON a.freelancer_job_id = f.id
                WHERE a.answer LIKE '%https://example.%'
                   OR (a.answer LIKE '%#portfolio%' AND NOT EXISTS (
                       SELECT 1 FROM projects p WHERE p.freelancer_id = f.freelancer_id
                         AND LOCATE(p.title, a.answer) > 0
                         AND LOCATE(CONCAT('/freelancers/', p.freelancer_id, '#portfolio'), a.answer) > 0))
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
                   OR w.budget <> (SELECT COALESCE(SUM(amount),0) FROM job_milestones WHERE job_id=j.id)
                   OR w.budget <> (SELECT COALESCE(SUM(amount),0) FROM work_project_milestones m
                                   WHERE m.work_project_id = w.id)
                """);
        check(db, "Project milestones differ from job plan", """
                SELECT m.id FROM work_projects w JOIN job_milestones m ON m.job_id=w.job_id
                LEFT JOIN work_project_milestones pm ON pm.work_project_id=w.id AND pm.sort_order=m.sort_order
                WHERE pm.id IS NULL OR m.title <> pm.title OR m.amount <> pm.amount
                   OR NOT (m.description <=> pm.description) OR m.percent * w.budget <> m.amount * 100
                """);
        check(db, "Wrong milestone task ownership", """
                SELECT m.id FROM work_project_milestones m
                JOIN work_projects p ON p.id=m.work_project_id
                JOIN client c ON c.id=p.client_id JOIN freelancer f ON f.id=p.freelancer_id
                LEFT JOIN work_project_tasks t ON t.milestone_id=m.id AND t.work_project_id=p.id
                GROUP BY m.id
                HAVING COUNT(t.id) <> 2
                    OR COUNT(CASE WHEN t.title=CONCAT('Thực hiện: ',LOWER(m.title)) AND t.assignee_user_id=f.user_id THEN 1 END) <> 1
                    OR COUNT(CASE WHEN t.title=CONCAT('Rà soát: ',LOWER(m.title)) AND t.assignee_user_id=c.user_id THEN 1 END) <> 1
                """);
        check(db, "Delivery outside its project, wrong participants or invalid review time", """
                SELECT d.id FROM work_project_deliverables d
                JOIN work_projects w ON w.id = d.work_project_id
                JOIN client c ON c.id = w.client_id JOIN freelancer f ON f.id = w.freelancer_id
                LEFT JOIN work_project_milestones m ON m.id = d.milestone_id AND m.work_project_id = w.id
                WHERE m.id IS NULL OR d.file_url LIKE '%example.com/%'
                   OR NOT (d.submitted_by <=> f.user_id) OR d.submitted_at < w.created_at
                   OR (d.review_status = 'PENDING' AND (d.reviewed_by IS NOT NULL OR d.reviewed_at IS NOT NULL))
                   OR (d.review_status <> 'PENDING' AND (NOT (d.reviewed_by <=> c.user_id)
                       OR d.reviewed_at IS NULL OR d.reviewed_at < d.submitted_at))
                """);
        check(db, "Milestone inconsistent with the latest delivery or its tasks", """
                SELECT m.id FROM work_project_milestones m
                JOIN work_project_tasks t ON t.milestone_id = m.id
                LEFT JOIN work_project_deliverables d ON d.id = (
                    SELECT x.id FROM work_project_deliverables x WHERE x.milestone_id = m.id
                    ORDER BY x.submitted_at DESC, x.id DESC LIMIT 1)
                WHERE t.work_project_id <> m.work_project_id
                   OR (t.status = 'DONE') <> (t.completed_at IS NOT NULL)
                   OR (m.status = 'APPROVED') <> (m.completed_at IS NOT NULL)
                   OR (m.status = 'APPROVED') <> (d.review_status <=> 'ACCEPTED')
                   OR (m.status = 'SUBMITTED') <> (d.review_status <=> 'PENDING')
                   OR (m.status = 'APPROVED' AND (m.completed_at < d.reviewed_at OR t.status <> 'DONE'))
                   OR (m.status = 'PENDING' AND t.status <> 'TODO')
                """);
        check(db, "Final acceptance requested before all milestones were approved", """
                SELECT w.id FROM work_projects w JOIN work_project_milestones m ON m.work_project_id = w.id
                LEFT JOIN (SELECT work_project_id, MAX(changed_at) AS requested_at
                           FROM work_project_status_history WHERE to_status = 'PENDING_ACCEPTANCE'
                           GROUP BY work_project_id) h ON h.work_project_id = w.id
                WHERE w.status IN ('PENDING_ACCEPTANCE','COMPLETED')
                  AND (h.requested_at IS NULL OR m.status <> 'APPROVED' OR m.completed_at > h.requested_at)
                """);
        check(db, "Project state differs from the last history entry", """
                SELECT w.id FROM work_projects w WHERE NOT (w.status <=> (
                    SELECT h.to_status FROM work_project_status_history h WHERE h.work_project_id = w.id
                    ORDER BY h.changed_at DESC, h.id DESC LIMIT 1))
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
