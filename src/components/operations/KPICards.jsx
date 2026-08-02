import { useEffect, useRef } from 'react';

/**
 * Executive KPI Cards with animated counters
 * Displays key operational metrics in a responsive grid
 */
export default function KPICards({ kpis, statusSummary, plantHealth }) {
  const cards = [
    { label: 'Total Machines', value: kpis.totalMachines, icon: '⚙️', color: 'blue' },
    { label: 'Running', value: statusSummary.running, icon: '🟢', color: 'green' },
    { label: 'Maintenance', value: statusSummary.maintenance, icon: '🟡', color: 'orange' },
    { label: 'Faulted', value: statusSummary.fault, icon: '🔴', color: 'red' },
    { label: 'High Risk', value: kpis.highRisk, icon: '⚠️', color: 'red' },
    { label: 'Avg Health', value: `${plantHealth}%`, icon: '💚', color: 'green', isString: true },
    { label: "Today's Downtime", value: `${kpis.todayDowntime}h`, icon: '⏱️', color: 'orange', isString: true },
    { label: 'Maintenance Due', value: kpis.maintenanceDue, icon: '🔧', color: 'orange' },
    { label: 'Avg MTBF', value: `${kpis.avgMTBF}h`, icon: '📈', color: 'blue', isString: true },
    { label: 'Avg MTTR', value: `${kpis.avgMTTR}h`, icon: '🔄', color: 'blue', isString: true },
  ];

  return (
    <section className="ops-kpi-section">
      <div className="ops-kpi-grid">
        {cards.map((card, i) => (
          <KPICard key={i} {...card} delay={i * 50} />
        ))}
      </div>
    </section>
  );
}

function KPICard({ label, value, icon, color, isString, delay }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Trigger entry animation with stagger
    el.style.opacity = '0';
    el.style.transform = 'translateY(12px)';
    const timer = setTimeout(() => {
      el.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }, delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div ref={ref} className={`ops-kpi-card ops-kpi-card--${color}`}>
      <span className="ops-kpi-icon">{icon}</span>
      <span className="ops-kpi-value">
        {isString ? value : <AnimatedCounter target={Number(value)} />}
      </span>
      <span className="ops-kpi-label">{label}</span>
    </div>
  );
}

/**
 * Simple animated counter that counts up from 0 to target
 */
function AnimatedCounter({ target }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || isNaN(target)) {
      if (el) el.textContent = target;
      return;
    }

    let start = 0;
    const duration = 800;
    const startTime = performance.now();

    function animate(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);
      el.textContent = current;
      if (progress < 1) requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }, [target]);

  return <span ref={ref}>0</span>;
}
