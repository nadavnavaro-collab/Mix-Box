/** GET /api/health: 200 with `up`, 503 with `down`. */
export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}
