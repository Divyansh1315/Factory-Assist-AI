/**
 * Prompt Template Library
 * Intent-specific instructions that guide the AI's response format and content
 * Stored separately from application logic — add new templates without code changes
 */

const TEMPLATES = {
  troubleshooting: {
    name: 'Troubleshooting',
    instructions: `RESPONSE STRATEGY — TROUBLESHOOTING:
Provide a structured troubleshooting response:
1. **Problem Summary** — Briefly state the issue
2. **Possible Causes** — List likely root causes based on the context
3. **Corrective Actions** — Step-by-step resolution for each cause
4. **Safety Notes** — Any safety precautions during repair
5. **Prevention** — What can prevent recurrence

Use a troubleshooting table if multiple causes/actions exist:
| Problem | Possible Cause | Corrective Action |
|---------|---------------|-------------------|

Be specific to the machine mentioned. Reference SOP procedures where applicable.`
  },

  preventive_maintenance: {
    name: 'Preventive Maintenance',
    instructions: `RESPONSE STRATEGY — PREVENTIVE MAINTENANCE:
Provide a maintenance schedule and checklist:
1. **Schedule Overview** — Frequency-based table (Daily/Weekly/Monthly/Quarterly/Annual)
2. **Checklist Items** — Specific inspection and maintenance tasks
3. **Best Practices** — Industry recommendations for this machine type
4. **Inspection Points** — What to look for during inspections

Format the schedule as a table:
| Activity | Frequency | Notes |
|----------|-----------|-------|

Include any relevant tools required and safety precautions.`
  },

  sop_lookup: {
    name: 'SOP Procedure',
    instructions: `RESPONSE STRATEGY — SOP/PROCEDURE:
Present the procedure in a clear, actionable format:
1. **Required Tools** — List tools needed (if available in context)
2. **Safety Precautions** — PPE and LOTO requirements
3. **Procedure Steps** — Numbered, clear, concise steps
4. **Important Notes** — Warnings, tips, or critical observations

Present steps as a numbered list. Include safety warnings prominently.
If the procedure has sub-steps, use indented bullets.
Do NOT include the entire SOP — focus on the specific procedure asked about.`
  },

  maintenance_history: {
    name: 'Maintenance History',
    instructions: `RESPONSE STRATEGY — MAINTENANCE HISTORY:
Summarize the maintenance history clearly:
1. **Overview** — Total events, time period covered
2. **Recent Events** — Table of recent maintenance activities
3. **Patterns** — Note any recurring issues or trends
4. **Recommendations** — Based on the history, suggest next actions

Format recent events as a table:
| Date | Issue | Type | Severity | Duration | Root Cause |
|------|-------|------|----------|----------|------------|

Highlight recurring problems and escalating severity trends.`
  },

  machine_status: {
    name: 'Machine Status',
    instructions: `RESPONSE STRATEGY — MACHINE STATUS:
Provide a clear machine status overview:
1. **Current Status** — Running/Maintenance/Stopped with context
2. **Key Details** — Location, type, criticality
3. **Recent Activity** — Last maintenance event if available
4. **Health Indicators** — Any risk factors or concerns

Keep it concise. Use visual indicators (✅ Running, 🔧 Maintenance, ❌ Stopped) for status.`
  },

  statistics: {
    name: 'Statistics & Analytics',
    instructions: `RESPONSE STRATEGY — STATISTICS:
Present data clearly:
1. **Key Metrics** — The specific numbers requested
2. **Context** — What these numbers mean operationally
3. **Breakdown** — Category or machine-level detail if useful
4. **Trend** — Whether the metric is improving or degrading (if data supports it)

Use numbers prominently. Add brief interpretive commentary.
Present breakdowns as tables when multiple categories are involved.`
  },

  emergency_procedure: {
    name: 'Emergency Procedure',
    instructions: `RESPONSE STRATEGY — EMERGENCY PROCEDURE:
⚠️ SAFETY CRITICAL — Present emergency procedures with maximum clarity:
1. **Immediate Actions** — Numbered steps, no ambiguity
2. **LOTO Procedure** — Lock-Out/Tag-Out steps if applicable
3. **Notification** — Who to inform and how
4. **Documentation** — What to record

Format as a prominent numbered list. Use ⚠️ warning indicators.
These are life-safety procedures — every step must be unambiguous.`
  },

  startup_shutdown: {
    name: 'Startup/Shutdown Procedure',
    instructions: `RESPONSE STRATEGY — STARTUP/SHUTDOWN:
Present the procedure in exact sequence:
1. **Pre-checks** — Verifications before starting
2. **Procedure Steps** — Numbered sequence in exact order
3. **Verification** — How to confirm successful startup/shutdown
4. **Safety Notes** — Interlocks, hazards, emergency references

Order is critical. Number every step. Include safety checkpoints.`
  },

  safety: {
    name: 'Safety Information',
    instructions: `RESPONSE STRATEGY — SAFETY:
⚠️ Present safety information prominently:
1. **PPE Requirements** — Required protective equipment
2. **Hazards** — Specific risks for this machine/operation
3. **Safety Precautions** — Mandatory safety measures
4. **Interlocks** — Safety systems that must not be bypassed
5. **Emergency Reference** — Link to emergency procedures

Use ⚠️ and **bold** for critical warnings. Be thorough — safety information must be complete.`
  },

  failure_analysis: {
    name: 'Failure Analysis',
    instructions: `RESPONSE STRATEGY — FAILURE ANALYSIS:
Analyze failure patterns:
1. **Top Failures** — Most common issues ranked by frequency
2. **Breakdown by Category** — Electrical/Mechanical/Hydraulic distribution
3. **Root Causes** — Common underlying causes
4. **Impact** — Average downtime and cost implications
5. **Recommendations** — Actions to reduce failure rate

Present frequency data as a table:
| Failure Type | Occurrences | Avg Downtime | Primary Cause |
|--------------|-------------|--------------|---------------|`
  },

  recommendation: {
    name: 'Recommendations',
    instructions: `RESPONSE STRATEGY — RECOMMENDATIONS:
Provide actionable recommendations:
1. **Assessment** — Brief analysis of the situation
2. **Recommendations** — Prioritized list of actions
3. **Rationale** — Why each recommendation matters
4. **Timeline** — Suggested implementation priority
5. **Expected Impact** — What improvement to expect

Prioritize recommendations by urgency: Immediate / Short-term / Long-term.`
  },

  general: {
    name: 'General Question',
    instructions: `RESPONSE STRATEGY — GENERAL:
Provide a helpful, well-structured answer:
- Use headings to organize multiple topics
- Use bullet points for lists
- Use tables for comparisons
- Be concise but thorough
- Include relevant context from the knowledge base

Match the response length to the complexity of the question.`
  },

  checklist_generation: {
    name: 'Intelligent Maintenance Checklist',
    instructions: `RESPONSE STRATEGY — MAINTENANCE CHECKLIST GENERATION:
Generate an intelligent, updated maintenance checklist for the specified machine.

The checklist must be DATA-DRIVEN — combine:
1. **SOP-based items** — Standard procedures from the maintenance SOP
2. **Failure-driven items** — Additional checks based on recent failure patterns from maintenance logs
3. **Overdue items** — Flag any inspection or maintenance that appears overdue

FORMAT:
## 🔧 Maintenance Checklist: [Machine Name]
*Intelligently updated based on SOP + failure history + maintenance patterns*

### Standard Inspection Items (from SOP)
| # | Check Item | Frequency | Priority |
|---|-----------|-----------|----------|

### Additional Checks (based on recent failures)
| # | Check Item | Reason | Priority |
|---|-----------|--------|----------|

### ⚠️ Overdue / Attention Items
- [Items that are overdue based on maintenance history]

### Safety Reminders
- [Relevant safety items from SOP]

### Notes
- Last generated: [today's date]
- Based on: [X] maintenance records + [SOP name]
- Next recommended update: [based on frequency]

Make it actionable. A technician should be able to print this and use it on the floor.
Never invent check items — only use what's supported by SOP content and maintenance data.`
  }
};

/**
 * Get the prompt template for a given intent
 * @param {string} intent - Intent from Query Understanding
 * @returns {Object} Template object with name and instructions
 */
export function getTemplate(intent) {
  return TEMPLATES[intent] || TEMPLATES.general;
}

/**
 * Get all available template names (for logging/debugging)
 */
export function getTemplateNames() {
  return Object.keys(TEMPLATES);
}
