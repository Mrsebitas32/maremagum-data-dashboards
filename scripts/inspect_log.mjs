import fs from 'node:fs';
import path from 'node:path';

const logPath = 'C:\\Users\\user\\.gemini\\antigravity\\brain\\57d1801f-5daa-4591-b7d4-a494c3ee39b0\\.system_generated\\logs\\transcript_full.jsonl';
const lines = fs.readFileSync(logPath, 'utf8').trim().split('\n').map(l => JSON.parse(l));
for (const entry of lines) {
  if (entry.tool_calls) {
    for (const tc of entry.tool_calls) {
      if (tc.name === 'call_mcp_tool') {
        console.log('CALL:', tc.id, tc.args?.ToolName, tc.args?.Arguments?.id, tc.args?.Arguments?.profile_type);
        break;
      }
    }
  }
  if (entry.type === 'tool_response' || (entry.source === 'tool' && entry.content)) {
    console.log('RESP keys:', Object.keys(entry), JSON.stringify(entry).slice(0, 350));
    break;
  }
}
// Also print one entry around 190-200 where MCP calls happened
for (let i = 150; i < Math.min(lines.length, 210); i++) {
  const e = lines[i];
  if (e.tool_calls?.some(t => t.name === 'call_mcp_tool')) {
    console.log('Found MCP call batch at line', i, 'count:', e.tool_calls.length);
    console.log('  sample tc:', JSON.stringify(e.tool_calls[0]));
    console.log('  next line:', JSON.stringify(lines[i+1]).slice(0, 400));
    break;
  }
}
