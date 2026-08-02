import { describe, it, expect, beforeAll } from 'vitest';
import { analyzeQuery, initRuleEngine } from '../ruleEngine.js';
import { INTENTS, QUERY_TYPES, CONFIDENCE_THRESHOLD } from '../config.js';
import { initDataService } from '../../dataService.js';

// Mock machine data for tests
const mockMachines = [
  { Machine_ID: 'M001', Machine_Name: 'Hydraulic Press 01', Machine_Type: 'Hydraulic Press', Status: 'Running', Location: 'Press Shop Line 1' },
  { Machine_ID: 'M004', Machine_Name: 'CNC Machine 01', Machine_Type: 'CNC Machine', Status: 'Running', Location: 'Machine Shop' },
  { Machine_ID: 'M007', Machine_Name: 'Conveyor System 01', Machine_Type: 'Conveyor System', Status: 'Running', Location: 'Assembly Line 1' },
];

beforeAll(() => {
  initDataService(mockMachines, []);
  initRuleEngine();
});

describe('Rule Engine — Intent Detection', () => {
  it('detects emergency procedure intent', () => {
    const result = analyzeQuery('What is the emergency stop procedure for CNC?');
    expect(result.intent).toBe(INTENTS.EMERGENCY_PROCEDURE);
    expect(result.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it('detects troubleshooting intent', () => {
    const result = analyzeQuery('How to fix bearing failure on Hydraulic Press?');
    expect(result.intent).toBe(INTENTS.TROUBLESHOOTING);
  });

  it('detects maintenance history intent', () => {
    const result = analyzeQuery('What maintenance was done on the CNC machine?');
    expect(result.intent).toBe(INTENTS.MAINTENANCE_HISTORY);
  });

  it('detects SOP lookup intent', () => {
    const result = analyzeQuery('How to maintain the CNC machine?');
    expect(result.intent).toBe(INTENTS.SOP_LOOKUP);
  });

  it('detects statistics intent', () => {
    const result = analyzeQuery('How many machines are currently operational?');
    expect(result.intent).toBe(INTENTS.STATISTICS);
  });

  it('detects preventive maintenance intent', () => {
    const result = analyzeQuery('Show me the preventive maintenance schedule');
    expect(result.intent).toBe(INTENTS.PREVENTIVE_MAINTENANCE);
  });

  it('detects safety intent', () => {
    const result = analyzeQuery('What are the safety precautions?');
    expect(result.intent).toBe(INTENTS.SAFETY);
  });

  it('differentiates history from procedural', () => {
    const history = analyzeQuery('What maintenance was done on Hydraulic Press?');
    const procedural = analyzeQuery('How to maintain the Hydraulic Press?');
    expect(history.intent).toBe(INTENTS.MAINTENANCE_HISTORY);
    expect(procedural.intent).toBe(INTENTS.SOP_LOOKUP);
  });
});

describe('Rule Engine — Entity Extraction', () => {
  it('extracts machine type', () => {
    const result = analyzeQuery('Show CNC machine troubleshooting guide');
    expect(result.entities.machineTypes).toContain('cnc machine');
  });

  it('extracts components', () => {
    const result = analyzeQuery('Spindle is making noise on CNC Machine');
    expect(result.entities.components).toContain('spindle');
  });

  it('extracts severity', () => {
    const result = analyzeQuery('Show me high severity incidents');
    expect(result.entities.severity).toBe('high');
  });

  it('extracts date ranges for "this month"', () => {
    const result = analyzeQuery('Failures this month');
    expect(result.entities.dateRange).not.toBeNull();
    expect(result.entities.dateRange.start).toBeTruthy();
  });
});

describe('Rule Engine — Query Classification', () => {
  it('classifies specific queries', () => {
    const result = analyzeQuery('Emergency stop procedure for CNC Machine');
    expect(result.queryType).toBe(QUERY_TYPES.SPECIFIC);
  });

  it('classifies broad queries', () => {
    const result = analyzeQuery('Show SOP');
    expect(result.queryType).toBe(QUERY_TYPES.BROAD);
  });
});

describe('Rule Engine — Ambiguity Detection', () => {
  it('detects ambiguous SOP query without machine', () => {
    const result = analyzeQuery('Show SOP');
    expect(result.ambiguous).toBe(true);
    expect(result.clarificationRequired).toBe(true);
    expect(result.clarificationOptions.length).toBeGreaterThan(0);
  });

  it('does not flag specific queries as ambiguous', () => {
    const result = analyzeQuery('Emergency stop procedure for CNC Machine');
    expect(result.ambiguous).toBe(false);
  });
});

describe('Rule Engine — Performance', () => {
  it('completes within 20ms', () => {
    const start = Date.now();
    for (let i = 0; i < 100; i++) {
      analyzeQuery('What is the emergency stop procedure for CNC machine?');
    }
    const elapsed = Date.now() - start;
    expect(elapsed / 100).toBeLessThan(20); // Average < 20ms
  });
});

describe('Rule Engine — Edge Cases', () => {
  it('handles empty query', () => {
    const result = analyzeQuery('');
    expect(result.intent).toBe(INTENTS.GENERAL);
    expect(result.confidence).toBeLessThan(CONFIDENCE_THRESHOLD);
  });

  it('handles single word', () => {
    const result = analyzeQuery('help');
    expect(result.intent).toBeTruthy();
  });

  it('handles very long query', () => {
    const longQuery = 'Tell me about the maintenance history of all hydraulic press machines and their common failures and what preventive actions should be taken and also show me the SOP';
    const result = analyzeQuery(longQuery);
    expect(result.intent).toBeTruthy();
  });
});
