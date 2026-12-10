import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Gauge, Play, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { MetricCard } from '../components/MetricCard';
import type { EvaluationReport } from '../types';

export const AnalyticsView: React.FC = () => {
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [loading, setLoading] = useState(false);

  const runBenchmark = async () => {
    setLoading(true);
    try {
      const data = await api.runEvaluation();
      setReport(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runBenchmark();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        className="card"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>
            Anomaly Detection & Rule Engine Evaluation Suite
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Reproducible evaluation over {report?.datasetSize ?? 600} labeled multi-sensor telemetry samples
            (EWMA + Z-Score detector & DAG evaluator)
          </div>
        </div>
        <button className="btn btn-primary" onClick={runBenchmark} disabled={loading}>
          <Play size={14} /> {loading ? 'Running Benchmark…' : 'Re-Run Evaluation'}
        </button>
      </div>

      {report && (
        <>
          <div className="kpi-grid">
            <MetricCard
              label="Anomaly F1-Score"
              value={`${report.anomalyMetrics.f1Score.toFixed(1)}%`}
              sublabel={`Precision ${report.anomalyMetrics.precision}% • Recall ${report.anomalyMetrics.recall}%`}
              accent="emerald"
              icon={<ShieldCheck size={19} />}
            />
            <MetricCard
              label="Detection Accuracy"
              value={`${report.anomalyMetrics.accuracy.toFixed(1)}%`}
              sublabel={`${report.datasetSize - report.warmupSamples} post-warmup samples`}
              accent="cyan"
              icon={<CheckCircle2 size={19} />}
            />
            <MetricCard
              label="Rule Eval p95 Latency"
              value={`${report.ruleEngineLatency.p95Ms.toFixed(3)} ms`}
              sublabel={`p50: ${report.ruleEngineLatency.p50Ms} ms • p99: ${report.ruleEngineLatency.p99Ms} ms`}
              accent="violet"
              icon={<Activity size={19} />}
            />
            <MetricCard
              label="Engine Throughput"
              value={`${report.ruleEngineLatency.throughputEvaluationsPerSec.toLocaleString()} /s`}
              sublabel={`Avg ${report.ruleEngineLatency.avgMs} ms per DAG evaluation`}
              accent="amber"
              icon={<Gauge size={19} />}
            />
          </div>

          <div className="grid-2">
            <div className="card">
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
                Confusion Matrix (Anomaly Detector)
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Actual \ Predicted</th>
                    <th>Predicted Anomaly</th>
                    <th>Predicted Normal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 600 }}>Actual Anomaly</td>
                    <td className="mono" style={{ color: '#34d399', fontWeight: 700 }}>
                      TP = {report.confusionMatrix.tp}
                    </td>
                    <td className="mono" style={{ color: '#fb7185' }}>
                      FN = {report.confusionMatrix.fn}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontWeight: 600 }}>Actual Normal</td>
                    <td className="mono" style={{ color: '#fbbf24' }}>
                      FP = {report.confusionMatrix.fp}
                    </td>
                    <td className="mono" style={{ color: '#34d399', fontWeight: 700 }}>
                      TN = {report.confusionMatrix.tn}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="card">
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
                Model & Engine Methodology
              </div>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  color: 'var(--text-secondary)',
                  fontSize: 13,
                  lineHeight: 1.7,
                }}
              >
                <li>
                  <strong>Rolling Z-Score Anomaly Scoring:</strong> Evaluates multi-dimensional
                  telemetry (Temperature, Humidity, Voltage, Vibration, Power kW) against a
                  30-sample sliding baseline with noise-floor regularization.
                </li>
                <li>
                  <strong>Memoized DAG Evaluator:</strong> Topological traversal with cycle guard
                  evaluates triggers, boolean gates (AND/OR/NOT), and stateful debounce counters
                  in sub-millisecond time.
                </li>
                <li>
                  <strong>Deterministic Benchmark:</strong> Seeded generator injects multi-metric
                  fault signatures post-warmup to validate precision, recall, and tail latency.
                </li>
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
