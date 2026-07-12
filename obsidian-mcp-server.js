#!/usr/bin/env node

const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { CallToolRequestSchema, ListToolsRequestSchema } = require('@modelcontextprotocol/sdk/types.js');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DEBUG_PORT = 8315;
const SCREENSHOT_DIR = 'C:/Projects/02-Active-Development/obsidian-playwright-mcp/screenshots';

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

let browser = null;
let mainWindow = null;
const consoleLogs = [];

async function connectToObsidian() {
  if (browser) {
    return { success: false, message: 'Already connected to Obsidian' };
  }

  try {
    const cdpUrl = 'http://localhost:' + DEBUG_PORT;
    console.error('Attempting to connect to: ' + cdpUrl);
    
    browser = await chromium.connectOverCDP(cdpUrl);
    const contexts = browser.contexts();
    
    if (contexts.length === 0) {
      throw new Error('No Obsidian windows found');
    }
    
    const pages = contexts[0].pages();
    if (pages.length === 0) {
      throw new Error('No pages found in Obsidian');
    }
    
    mainWindow = pages[0];
    consoleLogs.length = 0;
    
    mainWindow.on('console', msg => {
      const logEntry = {
        timestamp: new Date().toISOString(),
        type: msg.type(),
        text: msg.text()
      };
      consoleLogs.push(logEntry);
      
      if (msg.type() === 'error' || msg.type() === 'warning') {
        console.error('[OBSIDIAN ' + msg.type().toUpperCase() + ']', msg.text());
      }
    });

    const title = await mainWindow.title();
    const url = mainWindow.url();
    
    console.error('Successfully connected to: ' + title);
    
    return { 
      success: true, 
      title: title,
      url: url,
      message: 'Connected to Obsidian successfully'
    };
  } catch (error) {
    console.error('Connection failed: ' + error.message);
    return { 
      success: false, 
      error: error.message,
      hint: 'Make sure Obsidian is running with: --remote-debugging-port=8315'
    };
  }
}

async function takeScreenshot(filename) {
  if (!mainWindow) {
    return { success: false, message: 'Not connected to Obsidian. Run connect_to_obsidian first.' };
  }

  try {
    if (!filename) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      filename = 'obsidian-' + timestamp + '.png';
    }
    
    const fullPath = path.join(SCREENSHOT_DIR, filename);
    await mainWindow.screenshot({ path: fullPath, fullPage: false });
    
    return { 
      success: true, 
      path: fullPath,
      filename: filename
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function executeInRenderer(code) {
  if (!mainWindow) {
    return { success: false, message: 'Not connected to Obsidian' };
  }

  try {
    const result = await mainWindow.evaluate(code);
    return { 
      success: true, 
      result: result,
      resultType: typeof result
    };
  } catch (error) {
    return { 
      success: false, 
      error: error.message
    };
  }
}

async function getConsoleLogs(filter, limit) {
  let logs = consoleLogs;
  
  if (filter) {
    logs = logs.filter(log => 
      log.text.toLowerCase().includes(filter.toLowerCase()) ||
      log.type === filter
    );
  }
  
  const maxLogs = limit || 100;
  logs = logs.slice(-maxLogs).reverse();
  
  return { 
    success: true, 
    logs: logs, 
    count: logs.length,
    totalCaptured: consoleLogs.length
  };
}

async function getPageInfo() {
  if (!mainWindow) {
    return { success: false, message: 'Not connected to Obsidian' };
  }

  try {
    const title = await mainWindow.title();
    const url = mainWindow.url();
    
    const vaultInfo = await mainWindow.evaluate(() => {
      return {
        vaultName: app.vault.getName(),
        activeFile: app.workspace.getActiveFile()?.path || null
      };
    });
    
    return { 
      success: true, 
      title: title, 
      url: url,
      vaultName: vaultInfo.vaultName,
      activeFile: vaultInfo.activeFile
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function disconnect() {
  if (!browser) {
    return { success: false, message: 'Not connected' };
  }

  try {
    await browser.close();
    browser = null;
    mainWindow = null;
    consoleLogs.length = 0;
    return { success: true, message: 'Disconnected from Obsidian' };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

const server = new Server(
  {
    name: 'obsidian-automation',
    version: '2.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'connect_to_obsidian',
        description: 'Connect to Obsidian (must be running with --remote-debugging-port=8315)',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'take_screenshot',
        description: 'Take a screenshot of Obsidian window',
        inputSchema: {
          type: 'object',
          properties: {
            filename: { type: 'string', description: 'Optional filename (auto-generated if not provided)' }
          }
        }
      },
      {
        name: 'execute_in_renderer',
        description: 'Execute JavaScript in Obsidian (access to app, document, window)',
        inputSchema: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'JavaScript code to execute' }
          },
          required: ['code']
        }
      },
      {
        name: 'get_console_logs',
        description: 'Get console logs from Obsidian',
        inputSchema: {
          type: 'object',
          properties: {
            filter: { type: 'string', description: 'Filter by text or type (error, warning, log)' },
            limit: { type: 'number', description: 'Max number of logs to return (default 100)' }
          }
        }
      },
      {
        name: 'get_page_info',
        description: 'Get current page info (title, URL, vault, active file)',
        inputSchema: { type: 'object', properties: {} }
      },
      {
        name: 'disconnect',
        description: 'Disconnect from Obsidian',
        inputSchema: { type: 'object', properties: {} }
      }
    ]
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;
    let result;

    switch (name) {
      case 'connect_to_obsidian': result = await connectToObsidian(); break;
      case 'take_screenshot': result = await takeScreenshot(args?.filename); break;
      case 'execute_in_renderer': result = await executeInRenderer(args.code); break;
      case 'get_console_logs': result = await getConsoleLogs(args?.filter, args?.limit); break;
      case 'get_page_info': result = await getPageInfo(); break;
      case 'disconnect': result = await disconnect(); break;
      default: throw new Error('Unknown tool: ' + name);
    }

    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    return { 
      content: [{ 
        type: 'text', 
        text: JSON.stringify({ success: false, error: error.message }, null, 2) 
      }] 
    };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Obsidian Automation MCP Server running');
  console.error('Screenshots will be saved to: ' + SCREENSHOT_DIR);
}

main().catch(console.error);
