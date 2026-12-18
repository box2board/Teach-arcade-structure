export async function getWorkItems(sql, user, projectId = null) {
  return sql`SELECT t.id, COALESCE(p.name, t.project) AS project, t.project_id,
        t.category, t.description, t.status,
        to_jsonb(t) ? 'work_title' AS work_fields,
        to_jsonb(t)->>'work_title' AS work_title, to_jsonb(t)->>'assigned_to' AS assigned_to,
        to_jsonb(t)->>'pull_request_url' AS pull_request_url, to_jsonb(t)->>'test_plan' AS test_plan,
        to_jsonb(t)->>'review_notes' AS review_notes, to_jsonb(t)->>'reviewed_commit' AS reviewed_commit,
        to_jsonb(t)->>'test_decision' AS test_decision
      FROM devhq_tasks t LEFT JOIN devhq_projects p ON p.id=t.project_id AND p.owner_id=t.owner_id
      WHERE t.owner_id=${user.id} AND t.status <> 'archived' AND (${projectId}::uuid IS NULL OR t.project_id=${projectId}::uuid)
      ORDER BY t.created_at DESC LIMIT 100`;
}
